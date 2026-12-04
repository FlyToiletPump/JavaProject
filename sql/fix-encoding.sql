SET NAMES utf8mb4;
USE rbac_practice;

UPDATE sys_user SET nickname = '系统管理员' WHERE id = 1;
UPDATE sys_user SET nickname = '演示用户' WHERE id = 2;

UPDATE sys_role SET role_name = '超级管理员', description = '拥有全部菜单与接口权限' WHERE id = 1;
UPDATE sys_role SET role_name = '普通用户', description = '只能查看个人中心' WHERE id = 2;

UPDATE sys_menu SET menu_name = '系统管理' WHERE id = 1;
UPDATE sys_menu SET menu_name = '用户管理' WHERE id = 10;
UPDATE sys_menu SET menu_name = '新增用户' WHERE id = 11;
UPDATE sys_menu SET menu_name = '编辑用户' WHERE id = 12;
UPDATE sys_menu SET menu_name = '删除用户' WHERE id = 13;
UPDATE sys_menu SET menu_name = '分配角色' WHERE id = 14;
UPDATE sys_menu SET menu_name = '角色管理' WHERE id = 20;
UPDATE sys_menu SET menu_name = '新增角色' WHERE id = 21;
UPDATE sys_menu SET menu_name = '编辑角色' WHERE id = 22;
UPDATE sys_menu SET menu_name = '删除角色' WHERE id = 23;
UPDATE sys_menu SET menu_name = '分配菜单' WHERE id = 24;
UPDATE sys_menu SET menu_name = '菜单管理' WHERE id = 30;
UPDATE sys_menu SET menu_name = '新增菜单' WHERE id = 31;
UPDATE sys_menu SET menu_name = '编辑菜单' WHERE id = 32;
UPDATE sys_menu SET menu_name = '删除菜单' WHERE id = 33;
UPDATE sys_menu SET menu_name = '个人中心' WHERE id = 40;
