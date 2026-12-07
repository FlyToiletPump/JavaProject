# RBAC 项目全流程讲解稿

> 用途：项目演示、组内分享、答辩讲解、面试介绍。  
> 目标：不追求把所有配置讲全，而是用一条主线讲清楚：**页面点了什么 → 后端做了什么 → 数据库改了什么 → 页面为什么变化**。

---

## 0. 先记住一句话

这个项目的请求链路可以压缩成一条线：

```text
浏览器页面
  → fetch 请求
  → Spring Security 认证/授权
  → Controller 接参数
  → Service 做业务
  → Mapper 执行 SQL
  → MySQL 返回数据
  → ApiResponse 包装 JSON
  → 页面重新渲染
```

如果只记一句话，可以这样讲：

> **前端负责发请求和展示结果，Spring Security 负责确认“你是谁”，Controller 负责接活，Service 负责业务规则，Mapper 负责和 MySQL 打交道。**

---

## 1. 一张总图：请求到底怎么走

```text
┌─────────────────────────────┐
│ 浏览器页面                   │
│ index.html + app.js          │
│ 登录、用户管理、角色管理、菜单管理 │
└──────────────┬──────────────┘
               │ fetch /api/...
               │ Authorization: Bearer <JWT>
               ▼
┌─────────────────────────────┐
│ Tomcat                      │
│ 接收 HTTP 请求               │
└──────────────┬──────────────┘
               ▼
┌─────────────────────────────┐
│ Spring Security FilterChain │
│ 1. 放行静态资源、登录、注册    │
│ 2. JwtAuthenticationFilter  │
│    解析 Token → 查询用户权限  │
│ 3. 未登录返回 401            │
└──────────────┬──────────────┘
               ▼
┌─────────────────────────────┐
│ DispatcherServlet           │
│ 根据 URL 找到对应 Controller │
└──────────────┬──────────────┘
               ▼
┌─────────────────────────────┐
│ Controller                  │
│ @Valid 参数校验              │
│ @PreAuthorize 方法级鉴权     │
└──────────────┬──────────────┘
               ▼
┌─────────────────────────────┐
│ Service                     │
│ 业务校验、事务、组装返回数据   │
└──────────────┬──────────────┘
               ▼
┌─────────────────────────────┐
│ Mapper                      │
│ MyBatis-Plus CRUD / XML SQL │
└──────────────┬──────────────┘
               ▼
┌─────────────────────────────┐
│ MyBatis-Plus 拦截器          │
│ 分页、逻辑删除、字段自动填充   │
└──────────────┬──────────────┘
               ▼
┌─────────────────────────────┐
│ HikariCP → MySQL 8          │
└──────────────┬──────────────┘
               ▼
        ApiResponse JSON
               │
               ▼
        页面刷新、表格更新
```

---

## 2. 先讲清楚 RBAC 模型

这部分是理解整个项目的基础。

### 2.1 五张核心表

```text
sys_user          用户
sys_role          角色
sys_menu          菜单 / 按钮 / 权限标识
sys_user_role     用户和角色的关联表
sys_role_menu     角色和菜单的关联表
```

关系可以画成这样：

```text
sys_user
   │
   │ 1 个用户可以有多个角色
   ▼
sys_user_role
   │
   ▼
sys_role
   │
   │ 1 个角色可以有多个菜单/权限
   ▼
sys_role_menu
   │
   ▼
sys_menu
```

### 2.2 用两个账号理解权限

```text
admin
  → ADMIN 角色
  → 拥有系统管理全部菜单
  → 拥有 system:user:list、system:user:add、system:role:assign 等权限

demo
  → USER 角色
  → 只有个人中心
  → 只有 profile:view
```

后端登录后会把这些信息组装成两类权限：

```text
角色权限：ROLE_ADMIN、ROLE_USER
菜单权限：system:user:list、system:role:assign、profile:view
```

角色权限由 `sys_role.role_code` 加上 `ROLE_` 前缀得到，菜单权限直接来自 `sys_menu.permission`。

### 2.3 菜单表中最重要的字段

`sys_menu` 不只是一张“菜单表”，它同时也是权限表。

```text
menu_name    菜单名称，例如“用户管理”
menu_type    D=目录，M=菜单，B=按钮
permission   权限标识，例如 system:user:list
path         前端路由地址
```

所以：

```text
sys_menu.permission
        ↓
system:user:list
        ↓
后端 @PreAuthorize("hasAuthority('system:user:list')")
```

这就是“菜单权限”和“接口权限”能对应起来的原因。

---

## 3. 项目启动时：配置是怎么来的

这一部分不用讲太细，但演示前可以简单带一句。

```text
启动 Spring Boot
  → application.yml
  → spring.config.import=optional:nacos:rbac-practice.yaml
  → 如果 Nacos 可用，加载 Nacos 配置
  → 如果 Nacos 不可用，回退 application-local.yml
  → 创建 DataSource、MyBatis-Plus、JwtProperties 等对象
  → 启动 Tomcat
```

可以这样讲：

> Nacos 在这里主要承担配置中心角色。项目用了 `optional:nacos:...`，所以 Nacos 没启动时应用也能用本地配置启动，不会直接卡死。

---

## 4. 核心链路一：登录

这是最适合开场演示的一条链路。

### 4.1 页面动作

用户在登录页输入：

```text
admin / 123456
```

点击“登录系统”。

### 4.2 请求发起

前端 `app.js` 中的登录逻辑会调用：

```text
POST /api/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "123456"
}
```

### 4.3 后端处理

```text
POST /api/auth/login
  → SecurityConfig 放行登录接口
  → DispatcherServlet 找到 AuthController#login
  → @Valid 校验用户名和密码不能为空
  → AuthServiceImpl#login
      → CustomUserDetailsService#loadUserByUsername
          → SysUserMapper.selectByUsername
          → 查询用户角色
          → 查询用户权限
      → PasswordEncoder.matches 校验密码
      → JwtTokenProvider.createToken 生成 JWT
      → 组装 LoginVO
  → ApiResponse.ok(LoginVO)
  → Jackson 转成 JSON 返回
```

### 4.4 持久层做了什么

登录阶段主要查三部分数据：

```text
1. 用户
   sys_user
   WHERE username = ?
     AND deleted = 0
     AND status = 1

2. 角色
   sys_role
   INNER JOIN sys_user_role
   WHERE user_id = ?

3. 权限
   sys_menu
   INNER JOIN sys_role_menu
   INNER JOIN sys_user_role
   WHERE user_id = ?
```

这三步由 `SysUserMapper.xml` 中的 SQL 完成：

```text
selectByUsername
selectRolesByUserId
selectPermissionsByUserId
```

### 4.5 返回结果

登录成功后会返回：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "token": "eyJ...",
    "tokenType": "Bearer",
    "username": "admin",
    "nickname": "系统管理员",
    "roles": ["ADMIN"],
    "permissions": ["system:user:list", "system:user:add"]
  }
}
```

### 4.6 页面做了什么

前端拿到结果后：

```text
1. 把 token 存入 localStorage
2. 调用 /api/auth/me 获取当前用户信息
3. 根据 permissions 渲染导航菜单
4. 登录页隐藏，主界面显示
```

### 4.7 一句话总结

> **登录链路的核心是：验证用户名密码，查角色和权限，生成 JWT，前端保存 Token。**

---

## 5. 核心链路二：登录后刷新页面，如何恢复身份

登录后刷新页面，前端不会重新输入密码，而是使用已经保存的 Token。

### 5.1 请求发起

```text
GET /api/auth/me
Authorization: Bearer <JWT>
```

### 5.2 后端处理

```text
请求进入 JwtAuthenticationFilter
  → 从 Authorization 请求头取出 Token
  → JwtTokenProvider.validateToken 校验签名和过期时间
  → 从 Token 中取出 username
  → CustomUserDetailsService 重新查询数据库
      → 查用户
      → 查角色
      → 查权限
  → 写入 SecurityContext
  → 请求继续往下走
  → AuthController#me
  → AuthServiceImpl#profile
  → 返回 ProfileVO
```

### 5.3 这里有一个很重要的设计

JWT 里面**只存用户名**，不存角色和权限。

每次请求都会重新从数据库加载角色和权限，所以：

```text
管理员修改了某个角色的菜单权限
        ↓
用户下一次请求时
        ↓
JwtAuthenticationFilter 重新查数据库
        ↓
新权限立即生效
```

不需要用户重新登录。

### 5.4 页面拿到数据后

```text
/api/auth/me
  → 当前用户信息、角色、权限

/api/menus/current
  → 当前用户可见的菜单树
```

前端再根据 `permissions` 判断：

```text
有 system:user:list  → 显示“用户管理”
有 system:role:list  → 显示“角色管理”
有 system:menu:list  → 显示“菜单管理”
```

### 5.5 一句话总结

> **刷新页面时，Token 负责证明“我是谁”，数据库负责告诉系统“我有什么权限”。**

---

## 6. 核心链路三：用户管理分页查询

这是最典型的“查询链路”。

### 6.1 页面动作

点击左侧“用户管理”。

### 6.2 请求发起

前端 `loadUsers()` 会请求：

```text
GET /api/users?pageNum=1&pageSize=8
```

如果有搜索条件，还会带上：

```text
username=admin
status=1
```

### 6.3 后端处理

```text
GET /api/users
  → JwtAuthenticationFilter 恢复登录身份
  → SysUserController#page
  → @PreAuthorize("hasAuthority('system:user:list')")
      → 没有权限直接 403
  → SysUserServiceImpl#page
      → 构造 LambdaQueryWrapper
          → username like
          → status eq
          → create_time desc
      → userMapper.selectPage(...)
  → MyBatis-Plus 分页插件
      → 生成 COUNT SQL
      → 生成 LIMIT SQL
  → MySQL 返回分页数据
  → PageResult.of(...)
  → 为每个用户补充角色信息
  → 返回 JSON
```

### 6.4 持久层细节

这里用的是 MyBatis-Plus 的通用 CRUD：

```java
userMapper.selectPage(
    new Page<>(pageNum, pageSize),
    wrapper
);
```

MyBatis-Plus 会自动处理：

```text
1. 分页 COUNT 查询
2. LIMIT 分页查询
3. @TableLogic 逻辑删除条件 deleted = 0
4. create_time、update_time 自动填充
```

### 6.5 页面拿到结果后

```text
data.records  → 表格行
data.total    → 总数
data.current  → 当前页
data.size     → 每页条数
```

前端 `renderUserRows()` 把数据渲染成表格。

### 6.6 一句话总结

> **查询链路的核心是：Controller 接查询条件，Service 拼条件，Mapper 分页查库，前端渲染表格。**

> 补充说明：当前项目为了让代码直观，用户列表的每一行都会再查一次角色，存在 N+1 查询。练习项目这样写便于理解，真实项目可以改成批量查询。

---

## 7. 核心链路四：给用户分配角色

这是最典型的“写操作 + 事务链路”。

### 7.1 页面动作

用户管理 → 点击某个用户的“分配角色”。

### 7.2 先查角色列表

前端先请求：

```text
GET /api/roles?pageNum=1&pageSize=100
```

拿到角色后渲染复选框。

### 7.3 提交分配

用户勾选角色后点击“保存角色”：

```text
PUT /api/users/{id}/roles
Content-Type: application/json

[1, 2]
```

### 7.4 后端处理

```text
PUT /api/users/{id}/roles
  → JwtAuthenticationFilter 恢复身份
  → SysUserController#assignRoles
  → @PreAuthorize("hasAuthority('system:user:assign')")
  → SysUserServiceImpl#assignRoles
      → 开启事务 @Transactional
      → 校验用户是否存在
      → 角色 ID 去重
      → 校验角色 ID 是否有效
      → 删除该用户旧的 sys_user_role 关联
      → 插入新的 sys_user_role 关联
      → 事务提交
  → 返回成功
  → 前端重新加载用户列表
```

### 7.5 为什么要“先删后插”

因为前端提交的是“这个用户最终应该拥有哪些角色”，不是“新增一个角色”。

所以后端采用最简单直观的策略：

```text
先清空旧关系
再写入新关系
```

整个过程在同一个事务里，任何一步失败都会回滚。

### 7.6 一句话总结

> **分配角色改的是 `sys_user_role` 关系表，Service 负责事务，前端负责把最新结果重新查出来。**

---

## 8. 核心链路五：给角色分配菜单，权限如何生效

这是最能体现 RBAC 的一条链路。

### 8.1 页面动作

角色管理 → 点击某个角色的“分配菜单”。

### 8.2 前端请求

先查全部菜单：

```text
GET /api/menus
```

再提交选中的菜单 ID：

```text
PUT /api/roles/{id}/menus
Content-Type: application/json

[10, 11, 12, 13]
```

### 8.3 后端处理

```text
PUT /api/roles/{id}/menus
  → SysRoleController#assignMenus
  → @PreAuthorize("hasAuthority('system:role:assign')")
  → SysRoleServiceImpl#assignMenus
      → 开启事务
      → 校验角色是否存在
      → 菜单 ID 去重
      → 校验菜单 ID 是否有效
      → 删除该角色旧的 sys_role_menu 关联
      → 插入新的 sys_role_menu 关联
      → 事务提交
```

### 8.4 权限为什么下一次请求就生效

假设把“用户管理”的菜单权限分配给了某个角色：

```text
sys_role_menu 新增记录
        ↓
用户下一次请求
        ↓
JwtAuthenticationFilter
        ↓
CustomUserDetailsService
        ↓
selectPermissionsByUserId
        ↓
拿到新的 system:user:list
        ↓
@PreAuthorize 校验通过
```

因为权限不是写死在 JWT 里，而是每次请求重新查数据库，所以修改后不需要重新登录。

### 8.5 一句话总结

> **分配菜单改的是 `sys_role_menu`，真正生效发生在用户下一次请求时。**

### 8.6 补充：注册、修改密码、菜单维护

这三条链路可以快速带过，结构是一样的。

#### 注册链路

```text
POST /api/auth/register
  → AuthController#register
  → AuthServiceImpl#register（开启事务）
      → 查询用户名是否已存在
      → BCrypt 加密密码
      → 插入 sys_user
      → 查询 USER 默认角色
      → 插入 sys_user_role
  → 返回成功
  → 前端自动调用登录
```

#### 修改密码链路

```text
PUT /api/users/me/password
  → SysUserController#updatePassword
  → SysUserServiceImpl#updatePassword（开启事务）
      → 根据当前登录用户名查用户
      → 校验旧密码
      → BCrypt 加密新密码
      → updateById 更新 sys_user
  → 返回成功
```

#### 菜单维护链路

```text
POST   /api/menus        新增菜单 → menuMapper.insert
PUT    /api/menus/{id}   编辑菜单 → menuMapper.updateById
DELETE /api/menus/{id}   删除菜单 → 检查子菜单
                                  → menuMapper.deleteById
                                  → 删除 sys_role_menu 关联
```

用户和角色的新增、编辑、删除也是同样的模式：

```text
Controller 接请求
  → Service 校验并开启事务
  → Mapper 操作主表
  → 必要时同步维护关联表
  → 返回 ApiResponse
```

---

## 9. 权限控制的两层：前端隐藏 + 后端拦截

这是讲解 RBAC 时最容易被追问的地方。

### 9.1 前端层：控制“看不看得见”

前端根据 `/api/auth/me` 返回的 `permissions` 判断：

```javascript
hasPermission('system:user:list')
```

有权限才显示“用户管理”导航和操作按钮。

### 9.2 后端层：控制“能不能做”

后端在 Controller 上使用：

```java
@PreAuthorize("hasAuthority('system:user:list')")
```

没有权限时返回 403。

### 9.3 一定要强调

> **前端隐藏按钮只是体验优化，不是安全边界。**  
> 用户完全可以直接用 Postman 调接口，所以真正的权限校验必须在后端。

可以现场演示：

```text
demo 登录
→ 页面只显示“个人中心”
→ 用 Postman 直接请求 /api/users
→ 后端返回 403
```

这就同时证明了：

```text
前端权限控制有效
后端权限控制也有效
```

### 9.4 401 和 403 的区别

```text
401 Unauthorized：没有登录，或者 Token 无效/过期
403 Forbidden：已经登录，但当前用户没有这个权限
```

---

## 10. 持久层怎么讲

持久层可以分成两类来讲，听众会更容易理解。

### 10.1 第一类：MyBatis-Plus 通用 CRUD

适合单表操作：

```text
BaseMapper.insert
BaseMapper.selectById
BaseMapper.selectPage
BaseMapper.updateById
BaseMapper.deleteById
```

例如：

```java
userMapper.insert(user);
userMapper.updateById(user);
userMapper.deleteById(id);
```

### 10.2 第二类：自定义 XML SQL

适合多表关联查询：

```text
SysUserMapper.xml
  - selectByUsername
  - selectRolesByUserId
  - selectMenusByUserId
  - selectPermissionsByUserId

SysMenuMapper.xml
  - selectMenusByRoleId
```

例如查询用户权限：

```sql
SELECT DISTINCT m.permission
FROM sys_menu m
INNER JOIN sys_role_menu rm ON rm.menu_id = m.id
INNER JOIN sys_user_role ur ON ur.role_id = rm.role_id
WHERE ur.user_id = #{userId}
  AND m.deleted = 0
  AND m.status = 1
  AND m.permission IS NOT NULL
  AND m.permission <> ''
```

### 10.3 逻辑删除

`sys_user`、`sys_role`、`sys_menu` 都使用了：

```java
@TableLogic
private Integer deleted;
```

调用：

```java
mapper.deleteById(id);
```

实际执行的不是物理删除，而是：

```sql
UPDATE sys_user SET deleted = 1 WHERE id = ?
```

查询时会自动追加：

```sql
WHERE deleted = 0
```

关系表 `sys_user_role`、`sys_role_menu` 没有逻辑删除，采用的是物理删除后重新插入。

### 10.4 事务

写操作一般在 Service 上使用：

```java
@Transactional(rollbackFor = Exception.class)
```

典型场景：

```text
注册用户：插 sys_user + 插 sys_user_role
分配角色：删旧 sys_user_role + 插新 sys_user_role
分配菜单：删旧 sys_role_menu + 插新 sys_role_menu
删除用户/角色/菜单：主表 + 关联表一起处理
```

### 10.5 一句话总结

> **单表查询用 BaseMapper，多表关联用 XML，分页和逻辑删除交给 MyBatis-Plus，事务放在 Service。**

---

## 11. 现场演示建议：6 步讲完整个项目

### 第 1 步：admin 登录

打开：

```text
http://localhost:8080/
```

使用：

```text
admin / 123456
```

讲解词：

> 浏览器把用户名密码提交到 `/api/auth/login`，后端校验后返回 JWT，前端把 Token 存入 localStorage。

### 第 2 步：展示个人中心

可以看到：

```text
账号信息
角色
权限标识
当前菜单树
```

讲解词：

> 这里的数据来自 `/api/auth/me` 和 `/api/menus/current`，菜单树是根据当前用户的角色和菜单关联查出来的。

### 第 3 步：打开用户管理

展示分页、搜索、角色标签。

讲解词：

> 这个页面请求 `/api/users`，后端通过 `@PreAuthorize` 校验 `system:user:list`，然后由 Service 拼查询条件，Mapper 分页查 MySQL。

### 第 4 步：给用户分配角色

点击“分配角色”，勾选后保存。

讲解词：

> 这里改的是 `sys_user_role` 关系表，Service 使用事务先删除旧关系再插入新关系。

### 第 5 步：给角色分配菜单

进入角色管理，点击“分配菜单”。

讲解词：

> 这里改的是 `sys_role_menu`。因为 JWT 只存用户名，不存权限，所以下一次请求会重新查数据库，新权限立即生效。

### 第 6 步：切换到 demo 演示权限

退出登录，使用：

```text
demo / 123456
```

讲解词：

> demo 只有 `profile:view`，所以前端只显示个人中心。即使手动调用 `/api/users`，后端也会返回 403。这说明前端隐藏只是展示层，真正的安全边界在后端。

---

## 12. 一段可以直接照着说的串讲稿

> 这个项目是一个基于 Spring Boot 的 RBAC 权限演示系统。前端是 Spring Boot 托管的原生 HTML、CSS、JavaScript 页面，后端使用 Spring Security、JWT、MyBatis-Plus 和 MySQL。
>
> 先看登录。用户在页面输入用户名密码，前端调用 `/api/auth/login`。请求先进入 Spring Security 过滤器链，因为登录接口是公开的，所以会直接进入 `AuthController`。`AuthServiceImpl` 会调用 `CustomUserDetailsService` 查询用户、角色和权限，然后用 BCrypt 校验密码。校验通过后，`JwtTokenProvider` 生成 JWT，前端把 Token 存到 localStorage。
>
> 登录之后，每次请求都会携带 `Authorization: Bearer <token>`。`JwtAuthenticationFilter` 会解析 Token，拿到用户名，再重新查数据库加载最新的角色和权限，写入 `SecurityContext`。所以权限修改之后不需要重新登录。
>
> 进入用户管理后，页面请求 `/api/users`。Controller 上的 `@PreAuthorize` 会检查当前用户有没有 `system:user:list`。Service 使用 `LambdaQueryWrapper` 拼接查询条件，Mapper 使用 MyBatis-Plus 分页查询 MySQL。返回结果统一包装成 `ApiResponse`，前端再渲染表格。
>
> 写操作比如分配角色、分配菜单，会在 Service 上开启事务，修改关联表 `sys_user_role` 或 `sys_role_menu`。如果中间任何一步失败，整个操作会回滚。
>
> 最后是权限控制。前端根据权限隐藏导航和按钮，但真正的安全边界在后端。比如 demo 用户只有个人中心权限，页面上看不到用户管理；如果直接用 Postman 调 `/api/users`，后端仍然会返回 403。

---

## 13. 常见追问

### Q1：JWT 里存了什么？

只存用户名和过期时间等基础信息，不存角色和权限。

### Q2：为什么每次请求还要查数据库？

为了让权限修改立即生效。这个项目数据量小，查询成本可以接受；真实项目可以把权限缓存到 Redis。

### Q3：前端隐藏按钮就安全吗？

不安全。前端隐藏只是体验优化，真正的权限校验必须在后端 `@PreAuthorize` 完成。

### Q4：401 和 403 有什么区别？

```text
401：没登录，或者 Token 无效/过期
403：已经登录，但没有权限
```

### Q5：为什么分配角色要“先删后插”？

因为提交的是最终角色集合，不是增量。先删除旧关系，再插入新关系，逻辑最简单，也容易保证结果正确。

### Q6：为什么删除用户不是直接删数据？

`sys_user`、`sys_role`、`sys_menu` 使用了逻辑删除 `@TableLogic`，删除时只把 `deleted` 置为 1，查询时自动过滤。

### Q7：Nacos 挂了项目还能启动吗？

可以。项目使用了 `optional:nacos:...`，Nacos 不可用时会回退到 `application-local.yml`。

### Q8：为什么用户列表每一行都要查角色？

这是当前练习项目的实现方式，便于理解“用户 → 角色”的关联查询。真实项目可以改成批量查询，避免 N+1。

---

## 14. 代码入口速查

| 想讲的内容 | 先打开 |
| --- | --- |
| 前端如何发请求 | `src/main/resources/static/app.js` 的 `api()` |
| 登录入口 | `AuthController#login` |
| 登录业务 | `AuthServiceImpl#login` |
| JWT 生成与校验 | `JwtTokenProvider` |
| Token 过滤器 | `JwtAuthenticationFilter` |
| 用户加载与权限组装 | `CustomUserDetailsService` |
| 安全规则 | `SecurityConfig` |
| 用户分页 | `SysUserController#page`、`SysUserServiceImpl#page` |
| 分配角色 | `SysUserController#assignRoles`、`SysUserServiceImpl#assignRoles` |
| 分配菜单 | `SysRoleController#assignMenus`、`SysRoleServiceImpl#assignMenus` |
| 多表 SQL | `SysUserMapper.xml`、`SysMenuMapper.xml` |
| 统一返回 | `ApiResponse` |
| 异常处理 | `GlobalExceptionHandler` |
| 建表与初始数据 | `sql/init.sql` |

---

## 15. 最后用一张图收尾

```text
页面点击
  ↓
fetch + Bearer Token
  ↓
Spring Security：认证、授权
  ↓
Controller：接参数、校验、@PreAuthorize
  ↓
Service：业务规则、事务、组装数据
  ↓
Mapper：BaseMapper / XML SQL
  ↓
MyBatis-Plus：分页、逻辑删除、自动填充
  ↓
HikariCP → MySQL
  ↓
ApiResponse JSON
  ↓
页面更新
```

一句话收尾：

> **这个项目的主线就是：页面发请求，Security 认身份，Controller 接活，Service 做业务，Mapper 查改数据库，最后统一返回给页面。**
