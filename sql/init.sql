SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS rbac_practice DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE rbac_practice;

DROP TABLE IF EXISTS sys_role_menu;
DROP TABLE IF EXISTS sys_user_role;
DROP TABLE IF EXISTS sys_menu;
DROP TABLE IF EXISTS sys_role;
DROP TABLE IF EXISTS sys_user;

CREATE TABLE sys_user
(
    id          BIGINT       NOT NULL COMMENT '主键',
    username    VARCHAR(64)  NOT NULL COMMENT '登录账号',
    password    VARCHAR(100) NOT NULL COMMENT 'BCrypt 密码',
    nickname    VARCHAR(64)  DEFAULT NULL COMMENT '昵称',
    email       VARCHAR(128) DEFAULT NULL COMMENT '邮箱',
    phone       VARCHAR(32)  DEFAULT NULL COMMENT '手机号',
    status      TINYINT      NOT NULL DEFAULT 1 COMMENT '状态：1启用，0停用',
    deleted     TINYINT      NOT NULL DEFAULT 0 COMMENT '逻辑删除：0否，1是',
    create_time DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_user_username_deleted (username, deleted)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT ='系统用户表';

CREATE TABLE sys_role
(
    id          BIGINT      NOT NULL COMMENT '主键',
    role_code   VARCHAR(64) NOT NULL COMMENT '角色编码，例如 ADMIN',
    role_name   VARCHAR(64) NOT NULL COMMENT '角色名称',
    description VARCHAR(255) DEFAULT NULL COMMENT '角色描述',
    status      TINYINT     NOT NULL DEFAULT 1 COMMENT '状态：1启用，0停用',
    deleted     TINYINT     NOT NULL DEFAULT 0 COMMENT '逻辑删除：0否，1是',
    create_time DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_role_code_deleted (role_code, deleted)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT ='系统角色表';

CREATE TABLE sys_menu
(
    id          BIGINT      NOT NULL COMMENT '主键',
    parent_id   BIGINT      NOT NULL DEFAULT 0 COMMENT '父菜单ID，0表示顶级',
    menu_name   VARCHAR(64) NOT NULL COMMENT '菜单名称',
    menu_type   CHAR(1)     NOT NULL COMMENT '类型：D目录，M菜单，B按钮',
    permission  VARCHAR(128) DEFAULT NULL COMMENT '权限标识，例如 system:user:list',
    path        VARCHAR(255) DEFAULT NULL COMMENT '前端路由地址',
    component   VARCHAR(255) DEFAULT NULL COMMENT '前端组件地址',
    icon        VARCHAR(64)  DEFAULT NULL COMMENT '图标',
    sort        INT          NOT NULL DEFAULT 0 COMMENT '排序',
    visible     TINYINT      NOT NULL DEFAULT 1 COMMENT '是否可见：1是，0否',
    status      TINYINT      NOT NULL DEFAULT 1 COMMENT '状态：1启用，0停用',
    deleted     TINYINT      NOT NULL DEFAULT 0 COMMENT '逻辑删除：0否，1是',
    create_time DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    KEY idx_menu_parent_id (parent_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT ='系统菜单与权限表';

CREATE TABLE sys_user_role
(
    id          BIGINT   NOT NULL COMMENT '主键',
    user_id     BIGINT   NOT NULL COMMENT '用户ID',
    role_id     BIGINT   NOT NULL COMMENT '角色ID',
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_user_role (user_id, role_id),
    KEY idx_ur_role_id (role_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT ='用户角色关联表';

CREATE TABLE sys_role_menu
(
    id          BIGINT   NOT NULL COMMENT '主键',
    role_id     BIGINT   NOT NULL COMMENT '角色ID',
    menu_id     BIGINT   NOT NULL COMMENT '菜单ID',
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_role_menu (role_id, menu_id),
    KEY idx_rm_menu_id (menu_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT ='角色菜单关联表';

-- 密码统一为 123456 的 BCrypt 结果
INSERT INTO sys_user (id, username, password, nickname, email, phone, status)
VALUES (1, 'admin', '$2a$10$/zpce9GF4fW0xmfCWZk2MuHSX9frcj1JIMk7n1TPcUHDfU1clqy/i', '系统管理员', 'admin@example.com', '13800000001', 1),
       (2, 'demo', '$2a$10$/zpce9GF4fW0xmfCWZk2MuHSX9frcj1JIMk7n1TPcUHDfU1clqy/i', '演示用户', 'demo@example.com', '13800000002', 1);

INSERT INTO sys_role (id, role_code, role_name, description, status)
VALUES (1, 'ADMIN', '超级管理员', '拥有全部菜单与接口权限', 1),
       (2, 'USER', '普通用户', '只能查看个人中心', 1);

INSERT INTO sys_menu (id, parent_id, menu_name, menu_type, permission, path, component, icon, sort, visible, status)
VALUES (1, 0, '系统管理', 'D', 'system', '/system', NULL, 'Setting', 10, 1, 1),
       (10, 1, '用户管理', 'M', 'system:user:list', '/system/user', 'system/user/index', 'User', 10, 1, 1),
       (11, 10, '新增用户', 'B', 'system:user:add', NULL, NULL, NULL, 1, 0, 1),
       (12, 10, '编辑用户', 'B', 'system:user:edit', NULL, NULL, NULL, 2, 0, 1),
       (13, 10, '删除用户', 'B', 'system:user:delete', NULL, NULL, NULL, 3, 0, 1),
       (14, 10, '分配角色', 'B', 'system:user:assign', NULL, NULL, NULL, 4, 0, 1),
       (20, 1, '角色管理', 'M', 'system:role:list', '/system/role', 'system/role/index', 'Peoples', 20, 1, 1),
       (21, 20, '新增角色', 'B', 'system:role:add', NULL, NULL, NULL, 1, 0, 1),
       (22, 20, '编辑角色', 'B', 'system:role:edit', NULL, NULL, NULL, 2, 0, 1),
       (23, 20, '删除角色', 'B', 'system:role:delete', NULL, NULL, NULL, 3, 0, 1),
       (24, 20, '分配菜单', 'B', 'system:role:assign', NULL, NULL, NULL, 4, 0, 1),
       (30, 1, '菜单管理', 'M', 'system:menu:list', '/system/menu', 'system/menu/index', 'Menu', 30, 1, 1),
       (31, 30, '新增菜单', 'B', 'system:menu:add', NULL, NULL, NULL, 1, 0, 1),
       (32, 30, '编辑菜单', 'B', 'system:menu:edit', NULL, NULL, NULL, 2, 0, 1),
       (33, 30, '删除菜单', 'B', 'system:menu:delete', NULL, NULL, NULL, 3, 0, 1),
       (40, 0, '个人中心', 'M', 'profile:view', '/profile', 'profile/index', 'UserFilled', 20, 1, 1);

INSERT INTO sys_user_role (id, user_id, role_id)
VALUES (1, 1, 1),
       (2, 2, 2);

INSERT INTO sys_role_menu (id, role_id, menu_id)
SELECT 1000 + m.id, 1, m.id FROM sys_menu m;

INSERT INTO sys_role_menu (id, role_id, menu_id)
VALUES (9999, 2, 40);
