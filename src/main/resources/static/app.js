const TOKEN_KEY = 'rbac-practice-token';

const NAV_ITEMS = [
    { key: 'profile', label: '个人中心', subtitle: '查看账号、角色、权限与菜单' },
    { key: 'users', label: '用户管理', subtitle: '管理系统用户、状态与角色分配', permission: 'system:user:list' },
    { key: 'roles', label: '角色管理', subtitle: '维护角色并分配菜单权限', permission: 'system:role:list' },
    { key: 'menus', label: '菜单管理', subtitle: '维护目录、菜单与按钮权限', permission: 'system:menu:list' }
];

const state = {
    profile: null,
    active: 'profile',
    users: {
        pageNum: 1,
        pageSize: 8,
        total: 0,
        records: [],
        username: '',
        status: ''
    },
    roles: [],
    menus: []
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[character]));
}

function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

function setToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
}

function clearToken() {
    localStorage.removeItem(TOKEN_KEY);
}

function hasPermission(permission) {
    if (!permission) {
        return true;
    }
    return (state.profile?.permissions || []).includes(permission);
}

function toast(message, type = 'success') {
    const node = $('#toast');
    if (!node) {
        return;
    }
    node.textContent = message;
    node.className = `toast ${type}`;
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => node.classList.add('hidden'), 2800);
}

async function api(path, options = {}) {
    const headers = {
        'Content-Type': 'application/json',
        ...(options.headers || {})
    };
    const token = getToken();
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    let response;
    try {
        response = await fetch(path, { ...options, headers });
    } catch (error) {
        throw new Error('无法连接后端服务，请确认应用已启动');
    }

    const text = await response.text();
    let body = null;
    if (text) {
        try {
            body = JSON.parse(text);
        } catch (error) {
            body = { message: text };
        }
    }

    if (response.status === 401) {
        clearToken();
        showAuth();
        throw new Error(body?.message || '登录状态已失效，请重新登录');
    }

    if (!response.ok) {
        throw new Error(body?.message || `请求失败（${response.status}）`);
    }

    if (body && typeof body.code === 'number' && body.code !== 200) {
        throw new Error(body.message || '请求失败');
    }

    return body ? body.data : null;
}

function showAuth() {
    state.profile = null;
    $('#app-view')?.classList.add('hidden');
    $('#login-view')?.classList.remove('hidden');
    closeModal();
}

function showApp() {
    $('#login-view')?.classList.add('hidden');
    $('#app-view')?.classList.remove('hidden');
}

function applyProfile(profile) {
    state.profile = profile;
    const nickname = profile.nickname || profile.username;
    $('#sidebar-user').textContent = `${nickname}（${profile.username}）`;
    $('#current-nickname').textContent = nickname;
    $('#current-roles').textContent = (profile.roles || []).join(' / ') || '无角色';
    $('#avatar').textContent = nickname.slice(0, 1).toUpperCase();
}

async function loadProfile() {
    const profile = await api('/api/auth/me');
    applyProfile(profile);
}

function renderNav() {
    const nav = $('#nav');
    if (!nav) {
        return;
    }

    const items = NAV_ITEMS.filter((item) => hasPermission(item.permission));
    if (!items.some((item) => item.key === state.active)) {
        state.active = items[0]?.key || 'profile';
    }

    nav.innerHTML = '';
    items.forEach((item) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `nav-item ${item.key === state.active ? 'active' : ''}`;
        button.textContent = item.label;
        button.addEventListener('click', () => {
            state.active = item.key;
            renderNav();
        });
        nav.appendChild(button);
    });

    renderContent();
}

function renderContent() {
    const item = NAV_ITEMS.find((navItem) => navItem.key === state.active) || NAV_ITEMS[0];
    $('#page-title').textContent = item.label;
    $('#page-subtitle').textContent = item.subtitle;

    if (state.active === 'users') {
        renderUsersPage();
        return;
    }
    if (state.active === 'roles') {
        renderRolesPage();
        return;
    }
    if (state.active === 'menus') {
        renderMenusPage();
        return;
    }
    renderProfilePage();
}

function loadingCard() {
    return '<section class="card"><div class="empty">加载中...</div></section>';
}

function errorCard(message) {
    return `<section class="card"><div class="empty error">${escapeHtml(message)}</div></section>`;
}

function statusBadge(status) {
    return status === 1
        ? '<span class="badge green">启用</span>'
        : '<span class="badge red">停用</span>';
}

function menuTypeBadge(type) {
    const labels = {
        D: ['目录', 'blue'],
        M: ['菜单', 'purple'],
        B: ['按钮', 'orange']
    };
    const [label, color] = labels[type] || [type || '未知', ''];
    return `<span class="badge ${color}">${label}</span>`;
}

async function renderProfilePage() {
    const content = $('#content');
    content.innerHTML = loadingCard();

    try {
        const [profile, menus] = await Promise.all([
            api('/api/auth/me'),
            api('/api/menus/current')
        ]);
        applyProfile(profile);

        const roles = (profile.roles || []).map((role) => `<span class="badge blue">${escapeHtml(role)}</span>`).join('');
        const permissions = (profile.permissions || []).map((permission) => `<span class="chip">${escapeHtml(permission)}</span>`).join('');

        content.innerHTML = `
            <div class="grid two-col">
                <section class="card">
                    <div class="card-header">
                        <div>
                            <h3>账号信息</h3>
                            <p class="muted">当前登录用户的身份与权限</p>
                        </div>
                        <span class="badge blue">${escapeHtml(profile.username)}</span>
                    </div>
                    <dl class="info-list">
                        <div><dt>用户名</dt><dd>${escapeHtml(profile.username)}</dd></div>
                        <div><dt>昵称</dt><dd>${escapeHtml(profile.nickname || '-')}</dd></div>
                        <div><dt>邮箱</dt><dd>${escapeHtml(profile.email || '-')}</dd></div>
                        <div><dt>手机号</dt><dd>${escapeHtml(profile.phone || '-')}</dd></div>
                        <div><dt>角色</dt><dd>${roles || '<span class="muted">无角色</span>'}</dd></div>
                    </dl>
                    <div class="divider"></div>
                    <h4 class="section-title">权限标识</h4>
                    <div class="chips">${permissions || '<span class="muted">暂无权限</span>'}</div>
                    <div class="divider"></div>
                    <h4 class="section-title">修改密码</h4>
                    <form id="password-form" class="form-grid">
                        <label class="field">
                            <span>原密码</span>
                            <input name="oldPassword" type="password" required>
                        </label>
                        <label class="field">
                            <span>新密码</span>
                            <input name="newPassword" type="password" minlength="6" required>
                        </label>
                        <div class="form-actions span-2">
                            <button type="submit" class="btn primary">保存新密码</button>
                        </div>
                    </form>
                </section>
                <section class="card">
                    <div class="card-header">
                        <div>
                            <h3>当前菜单</h3>
                            <p class="muted">由角色关联的菜单权限生成</p>
                        </div>
                    </div>
                    ${renderMenuTree(menus)}
                </section>
            </div>
        `;

        $('#password-form').addEventListener('submit', handlePasswordSubmit);
    } catch (error) {
        content.innerHTML = errorCard(error.message);
    }
}

function renderMenuTree(nodes) {
    if (!nodes || nodes.length === 0) {
        return '<div class="empty">暂无可见菜单</div>';
    }
    return `<ul class="menu-tree">${nodes.map((node) => `
        <li>
            <div class="tree-node">
                ${menuTypeBadge(node.menuType)}
                <strong>${escapeHtml(node.menuName)}</strong>
                ${node.permission ? `<code>${escapeHtml(node.permission)}</code>` : ''}
            </div>
            ${node.children && node.children.length ? renderMenuTree(node.children) : ''}
        </li>
    `).join('')}</ul>`;
}

async function handlePasswordSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const submitButton = form.querySelector('button[type="submit"]');
    submitButton.disabled = true;

    try {
        await api('/api/users/me/password', {
            method: 'PUT',
            body: JSON.stringify({
                oldPassword: formData.get('oldPassword'),
                newPassword: formData.get('newPassword')
            })
        });
        form.reset();
        toast('密码修改成功');
    } catch (error) {
        toast(error.message, 'error');
    } finally {
        submitButton.disabled = false;
    }
}

async function renderUsersPage() {
    const content = $('#content');
    const canAdd = hasPermission('system:user:add');
    content.innerHTML = `
        <section class="card">
            <div class="card-header">
                <div>
                    <h3>用户列表</h3>
                    <p class="muted">共 <span id="user-total">0</span> 个用户</p>
                </div>
                ${canAdd ? '<button id="add-user-btn" type="button" class="btn primary">新增用户</button>' : ''}
            </div>
            <div class="toolbar">
                <input id="user-search" class="input" placeholder="按用户名搜索" value="${escapeHtml(state.users.username)}">
                <select id="user-status-filter" class="input">
                    <option value="">全部状态</option>
                    <option value="1" ${state.users.status === '1' ? 'selected' : ''}>启用</option>
                    <option value="0" ${state.users.status === '0' ? 'selected' : ''}>停用</option>
                </select>
                <button id="user-search-btn" type="button" class="btn">查询</button>
                <button id="user-reset-btn" type="button" class="btn ghost">重置</button>
            </div>
            <div class="table-wrap">
                <table class="table">
                    <thead>
                    <tr>
                        <th>ID</th>
                        <th>用户名</th>
                        <th>昵称</th>
                        <th>邮箱</th>
                        <th>手机号</th>
                        <th>状态</th>
                        <th>角色</th>
                        <th>操作</th>
                    </tr>
                    </thead>
                    <tbody id="user-table-body">
                    <tr><td colspan="8" class="empty">加载中...</td></tr>
                    </tbody>
                </table>
            </div>
            <div class="pagination">
                <button id="user-prev" type="button" class="btn ghost">上一页</button>
                <span id="user-page-info" class="muted"></span>
                <button id="user-next" type="button" class="btn ghost">下一页</button>
            </div>
        </section>
    `;

    if (canAdd) {
        $('#add-user-btn').addEventListener('click', () => openUserModal());
    }
    $('#user-search-btn').addEventListener('click', () => {
        state.users.username = $('#user-search').value.trim();
        state.users.status = $('#user-status-filter').value;
        state.users.pageNum = 1;
        loadUsers();
    });
    $('#user-reset-btn').addEventListener('click', () => {
        state.users.username = '';
        state.users.status = '';
        state.users.pageNum = 1;
        renderUsersPage();
    });
    $('#user-prev').addEventListener('click', () => {
        if (state.users.pageNum > 1) {
            state.users.pageNum -= 1;
            loadUsers();
        }
    });
    $('#user-next').addEventListener('click', () => {
        const totalPages = Math.max(1, Math.ceil(state.users.total / state.users.pageSize));
        if (state.users.pageNum < totalPages) {
            state.users.pageNum += 1;
            loadUsers();
        }
    });

    await loadUsers();
}

async function loadUsers() {
    const tbody = $('#user-table-body');
    if (!tbody) {
        return;
    }
    tbody.innerHTML = '<tr><td colspan="8" class="empty">加载中...</td></tr>';

    try {
        const params = new URLSearchParams({
            pageNum: String(state.users.pageNum),
            pageSize: String(state.users.pageSize)
        });
        if (state.users.username) {
            params.set('username', state.users.username);
        }
        if (state.users.status !== '') {
            params.set('status', state.users.status);
        }

        const page = await api(`/api/users?${params.toString()}`);
        state.users.records = page?.records || [];
        state.users.total = Number(page?.total || 0);
        renderUserRows();
    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty error">${escapeHtml(error.message)}</td></tr>`;
    }
}

function renderUserRows() {
    const tbody = $('#user-table-body');
    if (!tbody) {
        return;
    }

    const totalPages = Math.max(1, Math.ceil(state.users.total / state.users.pageSize));
    $('#user-total').textContent = state.users.total;
    $('#user-page-info').textContent = `第 ${state.users.pageNum} / ${totalPages} 页`;
    $('#user-prev').disabled = state.users.pageNum <= 1;
    $('#user-next').disabled = state.users.pageNum >= totalPages;

    if (state.users.records.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="empty">暂无用户数据</td></tr>';
        return;
    }

    tbody.innerHTML = state.users.records.map((user) => {
        const roles = (user.roles || [])
            .map((role) => `<span class="badge blue">${escapeHtml(role.roleCode)}</span>`)
            .join('') || '<span class="muted">未分配</span>';

        const actions = [];
        if (hasPermission('system:user:edit')) {
            actions.push(`<button type="button" class="btn small" data-user-action="edit" data-user-id="${user.id}">编辑</button>`);
        }
        if (hasPermission('system:user:assign')) {
            actions.push(`<button type="button" class="btn small" data-user-action="roles" data-user-id="${user.id}">分配角色</button>`);
        }
        if (hasPermission('system:user:delete')) {
            actions.push(`<button type="button" class="btn small danger" data-user-action="delete" data-user-id="${user.id}">删除</button>`);
        }

        return `
            <tr>
                <td>${user.id}</td>
                <td><strong>${escapeHtml(user.username)}</strong></td>
                <td>${escapeHtml(user.nickname || '-')}</td>
                <td>${escapeHtml(user.email || '-')}</td>
                <td>${escapeHtml(user.phone || '-')}</td>
                <td>${statusBadge(user.status)}</td>
                <td>${roles}</td>
                <td><div class="actions">${actions.join('') || '<span class="muted">无操作权限</span>'}</div></td>
            </tr>
        `;
    }).join('');

    $$('[data-user-action]', tbody).forEach((button) => {
        button.addEventListener('click', () => handleUserAction(button.dataset.userAction, button.dataset.userId));
    });
}

async function handleUserAction(action, id) {
    const user = state.users.records.find((item) => String(item.id) === String(id));
    if (!user) {
        return;
    }

    if (action === 'edit') {
        openUserModal(user);
        return;
    }
    if (action === 'roles') {
        openUserRolesModal(user);
        return;
    }
    if (action === 'delete') {
        if (!window.confirm(`确定删除用户「${user.username}」吗？`)) {
            return;
        }
        try {
            await api(`/api/users/${user.id}`, { method: 'DELETE' });
            toast('用户已删除');
            await loadUsers();
        } catch (error) {
            toast(error.message, 'error');
        }
    }
}

function openUserModal(user = null) {
    const isEdit = Boolean(user);
    openModal({
        title: isEdit ? '编辑用户' : '新增用户',
        submitText: isEdit ? '保存修改' : '创建用户',
        body: `
            <div class="form-grid">
                <label class="field">
                    <span>用户名 *</span>
                    <input name="username" value="${escapeHtml(user?.username || '')}" required>
                </label>
                <label class="field">
                    <span>密码</span>
                    <input name="password" type="password" placeholder="${isEdit ? '留空表示不修改' : '留空默认 123456'}">
                </label>
                <label class="field">
                    <span>昵称</span>
                    <input name="nickname" value="${escapeHtml(user?.nickname || '')}">
                </label>
                <label class="field">
                    <span>邮箱</span>
                    <input name="email" type="email" value="${escapeHtml(user?.email || '')}">
                </label>
                <label class="field">
                    <span>手机号</span>
                    <input name="phone" value="${escapeHtml(user?.phone || '')}">
                </label>
                <label class="field">
                    <span>状态</span>
                    <select name="status">
                        <option value="1" ${user?.status !== 0 ? 'selected' : ''}>启用</option>
                        <option value="0" ${user?.status === 0 ? 'selected' : ''}>停用</option>
                    </select>
                </label>
            </div>
        `,
        onSubmit: async (formData) => {
            const payload = Object.fromEntries(formData.entries());
            payload.status = Number(payload.status || 1);
            if (!payload.password) {
                delete payload.password;
            }

            if (isEdit) {
                await api(`/api/users/${user.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload)
                });
                toast('用户已更新');
            } else {
                await api('/api/users', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
                toast('用户已创建');
            }
            await loadUsers();
        }
    });
}

async function openUserRolesModal(user) {
    try {
        const page = await api('/api/roles?pageNum=1&pageSize=100');
        const roles = page?.records || [];
        const selectedIds = new Set((user.roles || []).map((role) => String(role.id)));

        const body = roles.length === 0
            ? '<div class="empty">暂无角色可分配</div>'
            : `<div class="check-list">${roles.map((role) => `
                <label class="check-item">
                    <input type="checkbox" name="roleIds" value="${role.id}" ${selectedIds.has(String(role.id)) ? 'checked' : ''}>
                    <span>
                        <strong>${escapeHtml(role.roleName)}</strong>
                        <small>${escapeHtml(role.roleCode)}${role.description ? ` · ${escapeHtml(role.description)}` : ''}</small>
                    </span>
                </label>
            `).join('')}</div>`;

        openModal({
            title: `分配角色：${user.username}`,
            submitText: '保存角色',
            body,
            onSubmit: async (formData, form) => {
                const roleIds = $$('input[name="roleIds"]:checked', form).map((input) => Number(input.value));
                await api(`/api/users/${user.id}/roles`, {
                    method: 'PUT',
                    body: JSON.stringify(roleIds)
                });
                toast('角色分配成功');
                await loadUsers();
            }
        });
    } catch (error) {
        toast(error.message, 'error');
    }
}

async function renderRolesPage() {
    const content = $('#content');
    const canAdd = hasPermission('system:role:add');
    content.innerHTML = `
        <section class="card">
            <div class="card-header">
                <div>
                    <h3>角色列表</h3>
                    <p class="muted">共 <span id="role-total">0</span> 个角色</p>
                </div>
                ${canAdd ? '<button id="add-role-btn" type="button" class="btn primary">新增角色</button>' : ''}
            </div>
            <div class="table-wrap">
                <table class="table">
                    <thead>
                    <tr>
                        <th>ID</th>
                        <th>角色编码</th>
                        <th>角色名称</th>
                        <th>描述</th>
                        <th>状态</th>
                        <th>操作</th>
                    </tr>
                    </thead>
                    <tbody id="role-table-body">
                    <tr><td colspan="6" class="empty">加载中...</td></tr>
                    </tbody>
                </table>
            </div>
        </section>
    `;

    if (canAdd) {
        $('#add-role-btn').addEventListener('click', () => openRoleModal());
    }
    await loadRoles();
}

async function loadRoles() {
    const tbody = $('#role-table-body');
    if (!tbody) {
        return;
    }
    tbody.innerHTML = '<tr><td colspan="6" class="empty">加载中...</td></tr>';

    try {
        const page = await api('/api/roles?pageNum=1&pageSize=100');
        state.roles = page?.records || [];
        $('#role-total').textContent = Number(page?.total || state.roles.length);
        renderRoleRows();
    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty error">${escapeHtml(error.message)}</td></tr>`;
    }
}

function renderRoleRows() {
    const tbody = $('#role-table-body');
    if (!tbody) {
        return;
    }
    if (state.roles.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty">暂无角色数据</td></tr>';
        return;
    }

    tbody.innerHTML = state.roles.map((role) => {
        const actions = [];
        if (hasPermission('system:role:edit')) {
            actions.push(`<button type="button" class="btn small" data-role-action="edit" data-role-id="${role.id}">编辑</button>`);
        }
        if (hasPermission('system:role:assign')) {
            actions.push(`<button type="button" class="btn small" data-role-action="menus" data-role-id="${role.id}">分配菜单</button>`);
        }
        if (hasPermission('system:role:delete')) {
            actions.push(`<button type="button" class="btn small danger" data-role-action="delete" data-role-id="${role.id}">删除</button>`);
        }

        return `
            <tr>
                <td>${role.id}</td>
                <td><strong>${escapeHtml(role.roleCode)}</strong></td>
                <td>${escapeHtml(role.roleName)}</td>
                <td>${escapeHtml(role.description || '-')}</td>
                <td>${statusBadge(role.status)}</td>
                <td><div class="actions">${actions.join('') || '<span class="muted">无操作权限</span>'}</div></td>
            </tr>
        `;
    }).join('');

    $$('[data-role-action]', tbody).forEach((button) => {
        button.addEventListener('click', () => handleRoleAction(button.dataset.roleAction, button.dataset.roleId));
    });
}

async function handleRoleAction(action, id) {
    const role = state.roles.find((item) => String(item.id) === String(id));
    if (!role) {
        return;
    }

    if (action === 'edit') {
        openRoleModal(role);
        return;
    }
    if (action === 'menus') {
        openRoleMenusModal(role);
        return;
    }
    if (action === 'delete') {
        if (!window.confirm(`确定删除角色「${role.roleName}」吗？`)) {
            return;
        }
        try {
            await api(`/api/roles/${role.id}`, { method: 'DELETE' });
            toast('角色已删除');
            await loadRoles();
        } catch (error) {
            toast(error.message, 'error');
        }
    }
}

function openRoleModal(role = null) {
    const isEdit = Boolean(role);
    openModal({
        title: isEdit ? '编辑角色' : '新增角色',
        submitText: isEdit ? '保存修改' : '创建角色',
        body: `
            <div class="form-grid">
                <label class="field">
                    <span>角色编码 *</span>
                    <input name="roleCode" value="${escapeHtml(role?.roleCode || '')}" placeholder="例如 AUDITOR" required>
                </label>
                <label class="field">
                    <span>角色名称 *</span>
                    <input name="roleName" value="${escapeHtml(role?.roleName || '')}" placeholder="例如 审计员" required>
                </label>
                <label class="field span-2">
                    <span>角色描述</span>
                    <textarea name="description" placeholder="描述该角色的职责">${escapeHtml(role?.description || '')}</textarea>
                </label>
                <label class="field">
                    <span>状态</span>
                    <select name="status">
                        <option value="1" ${role?.status !== 0 ? 'selected' : ''}>启用</option>
                        <option value="0" ${role?.status === 0 ? 'selected' : ''}>停用</option>
                    </select>
                </label>
            </div>
        `,
        onSubmit: async (formData) => {
            const payload = Object.fromEntries(formData.entries());
            payload.status = Number(payload.status || 1);

            if (isEdit) {
                await api(`/api/roles/${role.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload)
                });
                toast('角色已更新');
            } else {
                await api('/api/roles', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
                toast('角色已创建');
            }
            await loadRoles();
        }
    });
}

async function openRoleMenusModal(role) {
    try {
        const menus = await api('/api/menus');
        state.menus = menus || [];
        const selectedIds = new Set((role.menuIds || []).map(String));

        const menuRows = state.menus.length === 0
            ? '<div class="empty">暂无菜单可分配</div>'
            : `<div class="check-list">${state.menus.map((menu) => `
                <label class="check-item">
                    <input type="checkbox" name="menuIds" value="${menu.id}" ${selectedIds.has(String(menu.id)) ? 'checked' : ''}>
                    <span>
                        <strong>${escapeHtml(menu.menuName)}</strong>
                        <small>${menuTypeBadge(menu.menuType)} ${escapeHtml(menu.permission || '无权限标识')} · 父级：${escapeHtml(findMenuName(menu.parentId) || '顶级')}</small>
                    </span>
                </label>
            `).join('')}</div>`;

        openModal({
            title: `分配菜单：${role.roleName}`,
            submitText: '保存菜单权限',
            body: menuRows,
            onSubmit: async (formData, form) => {
                const menuIds = $$('input[name="menuIds"]:checked', form).map((input) => Number(input.value));
                await api(`/api/roles/${role.id}/menus`, {
                    method: 'PUT',
                    body: JSON.stringify(menuIds)
                });
                toast('菜单权限分配成功');
                await loadRoles();
            }
        });
    } catch (error) {
        toast(error.message, 'error');
    }
}

async function renderMenusPage() {
    const content = $('#content');
    const canAdd = hasPermission('system:menu:add');
    content.innerHTML = `
        <section class="card">
            <div class="card-header">
                <div>
                    <h3>菜单与权限</h3>
                    <p class="muted">共 <span id="menu-total">0</span> 条记录</p>
                </div>
                ${canAdd ? '<button id="add-menu-btn" type="button" class="btn primary">新增菜单</button>' : ''}
            </div>
            <div class="table-wrap">
                <table class="table">
                    <thead>
                    <tr>
                        <th>ID</th>
                        <th>名称</th>
                        <th>类型</th>
                        <th>权限标识</th>
                        <th>路由</th>
                        <th>父级</th>
                        <th>排序</th>
                        <th>状态</th>
                        <th>操作</th>
                    </tr>
                    </thead>
                    <tbody id="menu-table-body">
                    <tr><td colspan="9" class="empty">加载中...</td></tr>
                    </tbody>
                </table>
            </div>
        </section>
    `;

    if (canAdd) {
        $('#add-menu-btn').addEventListener('click', () => openMenuModal());
    }
    await loadMenus();
}

async function loadMenus() {
    const tbody = $('#menu-table-body');
    if (!tbody) {
        return;
    }
    tbody.innerHTML = '<tr><td colspan="9" class="empty">加载中...</td></tr>';

    try {
        state.menus = await api('/api/menus') || [];
        $('#menu-total').textContent = state.menus.length;
        renderMenuRows();
    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="9" class="empty error">${escapeHtml(error.message)}</td></tr>`;
    }
}

function findMenuName(menuId) {
    if (String(menuId) === '0') {
        return '顶级';
    }
    return state.menus.find((menu) => String(menu.id) === String(menuId))?.menuName || '';
}

function renderMenuRows() {
    const tbody = $('#menu-table-body');
    if (!tbody) {
        return;
    }
    if (state.menus.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="empty">暂无菜单数据</td></tr>';
        return;
    }

    tbody.innerHTML = state.menus.map((menu) => {
        const actions = [];
        if (hasPermission('system:menu:edit')) {
            actions.push(`<button type="button" class="btn small" data-menu-action="edit" data-menu-id="${menu.id}">编辑</button>`);
        }
        if (hasPermission('system:menu:delete')) {
            actions.push(`<button type="button" class="btn small danger" data-menu-action="delete" data-menu-id="${menu.id}">删除</button>`);
        }

        return `
            <tr>
                <td>${menu.id}</td>
                <td><strong>${escapeHtml(menu.menuName)}</strong></td>
                <td>${menuTypeBadge(menu.menuType)}</td>
                <td>${menu.permission ? `<code>${escapeHtml(menu.permission)}</code>` : '-'}</td>
                <td>${escapeHtml(menu.path || '-')}</td>
                <td>${escapeHtml(findMenuName(menu.parentId) || '-')}</td>
                <td>${menu.sort ?? 0}</td>
                <td>${statusBadge(menu.status)}</td>
                <td><div class="actions">${actions.join('') || '<span class="muted">无操作权限</span>'}</div></td>
            </tr>
        `;
    }).join('');

    $$('[data-menu-action]', tbody).forEach((button) => {
        button.addEventListener('click', () => handleMenuAction(button.dataset.menuAction, button.dataset.menuId));
    });
}

async function handleMenuAction(action, id) {
    const menu = state.menus.find((item) => String(item.id) === String(id));
    if (!menu) {
        return;
    }

    if (action === 'edit') {
        openMenuModal(menu);
        return;
    }
    if (action === 'delete') {
        if (!window.confirm(`确定删除菜单「${menu.menuName}」吗？`)) {
            return;
        }
        try {
            await api(`/api/menus/${menu.id}`, { method: 'DELETE' });
            toast('菜单已删除');
            state.menus = await api('/api/menus') || [];
            renderMenuRows();
            $('#menu-total').textContent = state.menus.length;
        } catch (error) {
            toast(error.message, 'error');
        }
    }
}

async function openMenuModal(menu = null) {
    try {
        state.menus = state.menus.length ? state.menus : (await api('/api/menus') || []);
        const isEdit = Boolean(menu);
        const excludedIds = isEdit ? collectDescendantIds(menu.id) : new Set();

        let parentOptions = '<option value="0">顶级菜单</option>';
        state.menus.forEach((item) => {
            if (excludedIds.has(String(item.id))) {
                return;
            }
            const selected = String(menu?.parentId ?? 0) === String(item.id) ? 'selected' : '';
            parentOptions += `<option value="${item.id}" ${selected}>${escapeHtml(item.menuName)}（${escapeHtml(menuTypeLabel(item.menuType))}）</option>`;
        });

        openModal({
            title: isEdit ? '编辑菜单' : '新增菜单',
            submitText: isEdit ? '保存修改' : '创建菜单',
            body: `
                <div class="form-grid">
                    <label class="field">
                        <span>父级菜单</span>
                        <select name="parentId">${parentOptions}</select>
                    </label>
                    <label class="field">
                        <span>菜单名称 *</span>
                        <input name="menuName" value="${escapeHtml(menu?.menuName || '')}" required>
                    </label>
                    <label class="field">
                        <span>菜单类型 *</span>
                        <select name="menuType" required>
                            <option value="D" ${menu?.menuType === 'D' ? 'selected' : ''}>目录 D</option>
                            <option value="M" ${menu?.menuType === 'M' ? 'selected' : ''}>菜单 M</option>
                            <option value="B" ${menu?.menuType === 'B' ? 'selected' : ''}>按钮 B</option>
                        </select>
                    </label>
                    <label class="field">
                        <span>权限标识</span>
                        <input name="permission" value="${escapeHtml(menu?.permission || '')}" placeholder="例如 system:user:list">
                    </label>
                    <label class="field">
                        <span>路由地址</span>
                        <input name="path" value="${escapeHtml(menu?.path || '')}" placeholder="例如 /system/user">
                    </label>
                    <label class="field">
                        <span>组件地址</span>
                        <input name="component" value="${escapeHtml(menu?.component || '')}" placeholder="例如 system/user/index">
                    </label>
                    <label class="field">
                        <span>图标</span>
                        <input name="icon" value="${escapeHtml(menu?.icon || '')}" placeholder="例如 User">
                    </label>
                    <label class="field">
                        <span>排序</span>
                        <input name="sort" type="number" value="${menu?.sort ?? 0}">
                    </label>
                    <label class="field">
                        <span>是否可见</span>
                        <select name="visible">
                            <option value="1" ${menu?.visible !== 0 ? 'selected' : ''}>可见</option>
                            <option value="0" ${menu?.visible === 0 ? 'selected' : ''}>隐藏</option>
                        </select>
                    </label>
                    <label class="field">
                        <span>状态</span>
                        <select name="status">
                            <option value="1" ${menu?.status !== 0 ? 'selected' : ''}>启用</option>
                            <option value="0" ${menu?.status === 0 ? 'selected' : ''}>停用</option>
                        </select>
                    </label>
                    <label class="field span-2">
                        <span>父级排序说明</span>
                        <input value="目录与菜单用于前端路由，按钮用于接口权限标识。" disabled>
                    </label>
                </div>
            `,
            onSubmit: async (formData) => {
                const payload = Object.fromEntries(formData.entries());
                payload.parentId = Number(payload.parentId || 0);
                payload.sort = Number(payload.sort || 0);
                payload.visible = Number(payload.visible || 1);
                payload.status = Number(payload.status || 1);

                if (isEdit) {
                    await api(`/api/menus/${menu.id}`, {
                        method: 'PUT',
                        body: JSON.stringify(payload)
                    });
                    toast('菜单已更新');
                } else {
                    await api('/api/menus', {
                        method: 'POST',
                        body: JSON.stringify(payload)
                    });
                    toast('菜单已创建');
                }

                state.menus = await api('/api/menus') || [];
                if (state.active === 'menus') {
                    renderMenuRows();
                    $('#menu-total').textContent = state.menus.length;
                }
            }
        });
    } catch (error) {
        toast(error.message, 'error');
    }
}

function collectDescendantIds(menuId) {
    const ids = new Set([String(menuId)]);
    let changed = true;
    while (changed) {
        changed = false;
        state.menus.forEach((menu) => {
            if (ids.has(String(menu.parentId)) && !ids.has(String(menu.id))) {
                ids.add(String(menu.id));
                changed = true;
            }
        });
    }
    return ids;
}

function menuTypeLabel(type) {
    return { D: '目录', M: '菜单', B: '按钮' }[type] || '未知';
}

function openModal({ title, body, submitText = '保存', onSubmit }) {
    const root = $('#modal-root');
    root.innerHTML = `
        <div class="modal-card">
            <div class="modal-header">
                <h3>${escapeHtml(title)}</h3>
                <button type="button" class="icon-btn" data-close-modal>×</button>
            </div>
            <form id="modal-form">
                <div class="modal-body">${body}</div>
                <div class="modal-footer">
                    <button type="button" class="btn ghost" data-close-modal>取消</button>
                    <button type="submit" class="btn primary">${escapeHtml(submitText)}</button>
                </div>
            </form>
        </div>
    `;
    root.classList.remove('hidden');
    root.onclick = (event) => {
        if (event.target === root) {
            closeModal();
        }
    };

    $$('[data-close-modal]', root).forEach((button) => {
        button.addEventListener('click', closeModal);
    });

    const form = $('#modal-form', root);
    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const submitButton = form.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        try {
            await onSubmit(new FormData(form), form);
            closeModal();
        } catch (error) {
            toast(error.message, 'error');
        } finally {
            submitButton.disabled = false;
        }
    });
}

function closeModal() {
    const root = $('#modal-root');
    if (!root) {
        return;
    }
    root.classList.add('hidden');
    root.innerHTML = '';
    root.onclick = null;
}

function bindAuthEvents() {
    $$('[data-auth-tab]').forEach((button) => {
        button.addEventListener('click', () => {
            const target = button.dataset.authTab;
            $$('[data-auth-tab]').forEach((tab) => tab.classList.toggle('active', tab === button));
            $('#login-form').classList.toggle('hidden', target !== 'login');
            $('#register-form').classList.toggle('hidden', target !== 'register');
        });
    });

    $('#login-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const username = $('#login-username').value.trim();
        const password = $('#login-password').value;
        const button = event.submitter;
        if (button) {
            button.disabled = true;
        }
        try {
            await login(username, password);
        } catch (error) {
            toast(error.message, 'error');
        } finally {
            if (button) {
                button.disabled = false;
            }
        }
    });

    $('#register-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const username = $('#reg-username').value.trim();
        const password = $('#reg-password').value;
        const button = event.submitter;
        if (button) {
            button.disabled = true;
        }
        try {
            await api('/api/auth/register', {
                method: 'POST',
                body: JSON.stringify({
                    username,
                    password,
                    nickname: $('#reg-nickname').value.trim(),
                    email: $('#reg-email').value.trim(),
                    phone: $('#reg-phone').value.trim()
                })
            });
            toast('注册成功，正在登录');
            await login(username, password);
        } catch (error) {
            toast(error.message, 'error');
        } finally {
            if (button) {
                button.disabled = false;
            }
        }
    });

    $('#logout-btn').addEventListener('click', () => {
        clearToken();
        state.active = 'profile';
        showAuth();
        toast('已退出登录');
    });
}

async function login(username, password) {
    const result = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
    });
    setToken(result.token);
    await loadProfile();
    showApp();
    renderNav();
    toast('登录成功');
}

async function init() {
    bindAuthEvents();

    if (!getToken()) {
        showAuth();
        return;
    }

    try {
        await loadProfile();
        showApp();
        renderNav();
    } catch (error) {
        clearToken();
        showAuth();
        if (error.message !== '登录状态已失效，请重新登录') {
            toast(error.message, 'error');
        }
    }
}

document.addEventListener('DOMContentLoaded', init);
