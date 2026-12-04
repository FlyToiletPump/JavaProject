# RBAC Practice：Java 权限系统练习项目

一个面向 Java 练习的 Spring Boot 项目，包含登录、注册、用户管理、角色管理、菜单/权限管理，以及基于菜单权限标识的 RBAC 鉴权。配置中心使用 Nacos Config，持久层使用 MyBatis-Plus + MySQL，认证使用 JWT + Spring Security。

## 1. 技术栈与版本

| 组件 | 版本 | 作用 |
| --- | --- | --- |
| JDK | 17+ | 运行环境，当前本机为 Temurin 17.0.20.1 |
| Spring Boot | 3.2.12 | Web 容器、自动配置、依赖管理 |
| Spring Cloud | 2023.0.5 | 配置加载基础设施 |
| Spring Cloud Alibaba | 2023.0.1.3 | Nacos Config 客户端 |
| Nacos Server | 2.3.2 | 配置中心，Docker 启动 |
| MyBatis-Plus | 3.5.7 | ORM、CRUD、分页、逻辑删除 |
| MySQL | 8.0.36 | 业务数据库，Docker 启动 |
| Spring Security | Boot 3.2.12 托管 | 认证、授权、密码加密 |
| JJWT | 0.12.6 | JWT 生成与校验 |

项目已通过 `mvn -B test`，1 个单元测试通过。

## 2. 环境检查与启动

本机已确认：

- JDK 17.0.20.1，满足 JDK 17+。
- Maven 3.9.16，满足 Maven 3.6+。
- Docker CLI 29.10.1、Docker Compose v5.8.1 已安装，但 Docker Desktop 守护进程当前未运行。

### 2.1 检查环境

在项目根目录执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\check-env.ps1
```

### 2.2 启动 MySQL 与 Nacos

先打开 Docker Desktop，确认 Docker 引擎可用后执行：

```powershell
docker compose up -d
```

该命令会：

1. 启动 MySQL 8，数据库 `rbac_practice`。
2. 首次启动卷时自动执行 `sql/init.sql`，建表并写入基础 RBAC 数据。
3. 启动 Nacos 2.3.2 单机模式，端口 `8848/9848/9849`。

> 如果需要重新初始化数据库，可执行 `docker compose down -v` 后再 `docker compose up -d`。该操作会删除 MySQL 数据卷，请先确认不需要保留数据。

### 2.3 发布 Nacos 配置

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\init-nacos-config.ps1
```

脚本会把 `config/rbac-practice.yaml` 发布为：

- Data ID：`rbac-practice.yaml`
- Group：`DEFAULT_GROUP`
- Namespace：public

### 2.4 启动应用

```powershell
mvn spring-boot:run
```

启动后访问：

```powershell
Invoke-RestMethod -Uri 'http://localhost:8080/actuator/health'
```

如果 Nacos 未启动，应用仍可启动，因为配置导入使用了 `optional:nacos:rbac-practice.yaml`；此时会使用 `application-local.yml` 中的本地配置。若 Nacos 已启动但未发布配置，应用也会回退到本地配置。

### 2.5 打开前端演示界面

前端页面由 Spring Boot 直接托管，启动应用后浏览器访问：

```text
http://localhost:8080/
```

页面包含：

- 登录、注册
- 个人中心：账号信息、角色、权限标识、当前菜单、修改密码
- 用户管理：分页查询、新增、编辑、删除、分配角色
- 角色管理：新增、编辑、删除、分配菜单
- 菜单管理：目录/菜单/按钮维护
- 权限控制：没有权限的页面和按钮会自动隐藏，后端仍会做最终鉴权

前端源码位于：

```text
src/main/resources/static/index.html
src/main/resources/static/app.js
src/main/resources/static/style.css
```

如果修改了前端文件或 `SecurityConfig`，需要重启 Spring Boot 应用后刷新浏览器。

## 3. 默认账号

| 账号 | 密码 | 角色 | 权限范围 |
| --- | --- | --- | --- |
| `admin` | `123456` | `ADMIN` | 全部菜单与接口权限 |
| `demo` | `123456` | `USER` | 仅个人中心 `profile:view` |

注册接口默认给新用户分配 `USER` 角色。

## 4. 核心目录结构

```text
src/main/java/com/example/rbacpractice
├── common/           统一响应、异常处理、分页结果
├── config/           MyBatis-Plus、Spring Security、JWT 配置属性
├── controller/       REST 接口入口
├── dto/              请求参数对象
├── entity/           数据库实体
├── mapper/           MyBatis-Plus Mapper 接口
├── security/         JWT Filter、UserDetailsService、Security 工具类
├── service/          业务逻辑接口
│   └── impl/         业务逻辑实现
├── vo/               响应视图对象
└── RbacPracticeApplication.java

src/main/resources
├── application.yml             主配置、Nacos 配置导入
├── application-local.yml       本地回退配置
└── mapper/                     自定义 SQL XML

sql/init.sql                    建表与初始数据
config/rbac-practice.yaml       Nacos 配置内容
docker-compose.yml              MySQL + Nacos
scripts/                        环境检查与 Nacos 配置发布脚本
```

## 5. RBAC 数据模型

```text
sys_user (用户)
   └── sys_user_role (用户-角色关联)
          └── sys_role (角色)
                 └── sys_role_menu (角色-菜单关联)
                        └── sys_menu (菜单/权限)
```

核心表：

| 表 | 说明 |
| --- | --- |
| `sys_user` | 用户账号、密码、状态、逻辑删除 |
| `sys_role` | 角色编码、角色名称、状态 |
| `sys_menu` | 目录、菜单、按钮；`permission` 字段存放权限标识 |
| `sys_user_role` | 用户与角色多对多关系 |
| `sys_role_menu` | 角色与菜单/权限多对多关系 |

权限标识示例：

- `system:user:list`：查询用户
- `system:user:add`：新增用户
- `system:role:assign`：给角色分配菜单
- `system:menu:delete`：删除菜单
- `profile:view`：查看个人中心

Spring Security 中的权限来源有两类：

1. 角色权限：`ROLE_` + `sys_role.role_code`，例如 `ROLE_ADMIN`。
2. 菜单权限：`sys_menu.permission`，例如 `system:user:list`。

登录时 JWT 只保存用户名；每次请求都会重新从数据库加载角色和权限，所以修改后的权限在用户下次请求时立即生效，不需要重新登录。

## 6. 接口清单

| 方法 | 路径 | 权限 | 说明 |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | 公开 | 注册，默认分配 `USER` 角色 |
| POST | `/api/auth/login` | 公开 | 登录，返回 JWT、角色、权限 |
| GET | `/api/auth/me` | 已登录 | 当前用户信息、权限、菜单树 |
| PUT | `/api/users/me/password` | 已登录 | 修改当前用户密码 |
| GET | `/api/users` | `system:user:list` | 用户分页 |
| GET | `/api/users/{id}` | `system:user:list` | 用户详情 |
| POST | `/api/users` | `system:user:add` | 新增用户 |
| PUT | `/api/users/{id}` | `system:user:edit` | 编辑用户 |
| DELETE | `/api/users/{id}` | `system:user:delete` | 删除用户 |
| PUT | `/api/users/{id}/roles` | `system:user:assign` | 给用户分配角色 |
| GET | `/api/roles` | `system:role:list` | 角色分页 |
| GET | `/api/roles/{id}` | `system:role:list` | 角色详情，含 menuIds |
| POST | `/api/roles` | `system:role:add` | 新增角色 |
| PUT | `/api/roles/{id}` | `system:role:edit` | 编辑角色 |
| DELETE | `/api/roles/{id}` | `system:role:delete` | 删除角色 |
| PUT | `/api/roles/{id}/menus` | `system:role:assign` | 给角色分配菜单 |
| GET | `/api/menus` | `system:menu:list` | 菜单列表 |
| GET | `/api/menus/tree` | `system:menu:list` | 菜单树 |
| GET | `/api/menus/current` | 已登录 | 当前用户可见菜单树 |
| POST | `/api/menus` | `system:menu:add` | 新增菜单 |
| PUT | `/api/menus/{id}` | `system:menu:edit` | 编辑菜单 |
| DELETE | `/api/menus/{id}` | `system:menu:delete` | 删除菜单 |

### 调用示例

```powershell
$login = Invoke-RestMethod -Uri 'http://localhost:8080/api/auth/login' `
  -Method Post -ContentType 'application/json' `
  -Body '{"username":"admin","password":"123456"}'

$token = $login.data.token

Invoke-RestMethod -Uri 'http://localhost:8080/api/users?pageNum=1&pageSize=10' `
  -Headers @{ Authorization = "Bearer $token" }

Invoke-RestMethod -Uri 'http://localhost:8080/api/menus/current' `
  -Headers @{ Authorization = "Bearer $token" }
```

所有业务响应统一为：

```json
{
  "code": 200,
  "message": "success",
  "data": {},
  "timestamp": 1730000000000
}
```

## 7. 完整请求链路讲解

### 7.1 总体调用链

```text
请求发起方（浏览器 / Postman / 前端）
    ↓
Tomcat Servlet Container
    ↓
Spring Security FilterChain
    ├─ CorsFilter
    ├─ JwtAuthenticationFilter（解析 Token、加载用户权限、写入 SecurityContext）
    ├─ UsernamePasswordAuthenticationFilter（本项目未使用表单登录）
    ├─ ExceptionTranslationFilter（401/403 JSON 响应）
    └─ AuthorizationFilter（URL 级别鉴权）
    ↓
DispatcherServlet
    ↓
Controller（@Valid 参数校验、@PreAuthorize 方法级鉴权）
    ↓
Service（业务逻辑、事务、权限数据组装）
    ↓
Mapper（MyBatis-Plus BaseMapper + 自定义 XML SQL）
    ↓
MyBatis-Plus 拦截器（分页插件、逻辑删除、字段自动填充）
    ↓
HikariCP 连接池
    ↓
MySQL 8
```

### 7.2 启动阶段：配置加载链路

```text
application.yml
    ├─ spring.profiles.active=local（默认）
    ├─ spring.cloud.nacos.config.*（Nacos 地址、命名空间、分组）
    └─ spring.config.import=optional:nacos:rbac-practice.yaml
         ↓
application-local.yml（本地数据库、JWT 默认配置）
         ↓
Nacos Config（若可达，优先级高于本地配置）
         ↓
DataSource / MyBatis-Plus / JwtProperties 等 Bean
```

说明：

- `optional:` 表示 Nacos 不可达或配置不存在时应用仍可启动。
- 可通过环境变量覆盖：`NACOS_SERVER_ADDR`、`NACOS_NAMESPACE`、`NACOS_GROUP`、`DB_URL`、`DB_USERNAME`、`DB_PASSWORD`、`JWT_SECRET`。
- 若修改 Nacos 中的 `jwt.secret`，已签发的 Token 会失效，需要重新登录。

### 7.3 登录链路：POST `/api/auth/login`

```text
1. 客户端提交 {"username":"admin","password":"123456"}
2. Spring Security FilterChain 放行 /api/auth/login
3. DispatcherServlet 根据路径匹配 AuthController#login
4. @Valid 校验 LoginRequest，用户名或密码为空则直接返回 400
5. AuthController 调用 AuthServiceImpl#login
6. AuthServiceImpl 调用 CustomUserDetailsService#loadUserByUsername
7. CustomUserDetailsService 调用 SysUserMapper.selectByUsername
   → SysUserMapper.xml
   → MyBatis 执行 SQL：
        SELECT ... FROM sys_user
        WHERE username = ? AND deleted = 0 AND status = 1
   → MySQL 返回用户行
8. CustomUserDetailsService 继续查询：
   - selectRolesByUserId：用户 → 用户角色 → 角色
   - selectPermissionsByUserId：用户 → 角色 → 角色菜单 → 菜单权限
   组装 GrantedAuthority 集合：ROLE_ADMIN、system:user:list、...
9. AuthServiceImpl 使用 PasswordEncoder.matches 校验密码
10. JwtTokenProvider.createToken("admin") 生成签名 JWT
11. AuthServiceImpl 组装 LoginVO：token、tokenType、角色、权限
12. Controller 包装为 ApiResponse.ok(data)
13. Jackson 序列化为 JSON，返回客户端
```

对应代码入口：

```text
controller/AuthController.java
service/impl/AuthServiceImpl.java
security/CustomUserDetailsService.java
mapper/SysUserMapper.java
resources/mapper/SysUserMapper.xml
security/JwtTokenProvider.java
```

### 7.4 携带 Token 访问链路：GET `/api/users`

```text
1. 客户端请求头携带 Authorization: Bearer <JWT>
2. JwtAuthenticationFilter#resolveToken 提取 Token
3. JwtTokenProvider#validateToken 校验签名和过期时间
4. JwtTokenProvider#getUsername 读取 subject，即用户名
5. CustomUserDetailsService#loadUserByUsername 再次查询数据库
   → 获取最新角色和权限，写入 UserDetails
6. 构造 UsernamePasswordAuthenticationToken 并写入 SecurityContext
7. AuthorizationFilter 判断 URL 是否已认证；未登录返回 401
8. DispatcherServlet 进入 SysUserController#page
9. @PreAuthorize("hasAuthority('system:user:list')") 由 Spring AOP 拦截
   → 从 SecurityContext 读取权限
   → 没有 system:user:list 则抛出 AccessDeniedException → 403
10. SysUserServiceImpl#page 构造 LambdaQueryWrapper
    → like 用户名、eq 状态、按创建时间倒序
11. 调用 SysUserMapper.selectPage(new Page<>(pageNum, pageSize), wrapper)
12. MyBatis-Plus 分页插件改写 SQL：
    - 自动追加 deleted = 0（@TableLogic）
    - 生成 LIMIT/OFFSET
    - 生成 COUNT 查询
13. HikariCP 从连接池取连接，JDBC 执行 SQL，MySQL 返回结果
14. Service 遍历用户，调用 selectRolesByUserId 填充每个用户的角色
15. PageResult.of 转换为统一分页结构
16. Controller 包装 ApiResponse.ok，Jackson 序列化返回
```

对应代码入口：

```text
security/JwtAuthenticationFilter.java
config/SecurityConfig.java
controller/SysUserController.java
service/impl/SysUserServiceImpl.java
mapper/SysUserMapper.java
config/MybatisPlusConfig.java
entity/SysUser.java（@TableLogic）
```

### 7.5 写操作链路：PUT `/api/roles/{id}/menus`

```text
1. 前端提交菜单 ID 数组
2. JWT Filter 解析 Token，加载权限
3. @PreAuthorize("hasAuthority('system:role:assign')") 校验权限
4. SysRoleController#assignMenus 接收 id 与 menuIds
5. SysRoleServiceImpl#assignMenus 开启事务
6. 校验角色是否存在：roleMapper.selectById
7. 去重 menuIds，使用 menuMapper.selectBatchIds 校验菜单有效性
8. roleMenuMapper.delete：删除该角色旧关联
9. 循环插入 sys_role_menu 新关联
10. 事务提交；任意步骤失败则整体回滚
11. 返回 ApiResponse.ok()
```

### 7.6 注册链路：POST `/api/auth/register`

```text
AuthController#register
    → AuthServiceImpl#register（@Transactional）
        → 查询用户名是否已存在
        → PasswordEncoder.encode 加密密码
        → userMapper.insert 插入 sys_user
        → roleMapper.selectOne 查询 USER 角色
        → userRoleMapper.insert 绑定默认角色
    → 返回成功响应
```

### 7.7 持久层细节

持久层分为两类：

1. **MyBatis-Plus 通用 CRUD**

   - `BaseMapper.insert/selectById/selectPage/updateById/deleteById`
   - `LambdaQueryWrapper` 构造类型安全条件
   - `@TableLogic` 自动把 `deleteById` 转为逻辑删除，并在查询时追加 `deleted = 0`
   - `MetaObjectHandler` 自动填充 `create_time`、`update_time`

2. **自定义 XML SQL**

   - `SysUserMapper.xml`：按用户名查用户、查用户角色、查用户菜单、查用户权限
   - `SysMenuMapper.xml`：按角色查菜单
   - 多表关联全部放在 XML 中，便于阅读和练习 SQL

分页请求示例：

```json
{
  "pageNum": 1,
  "pageSize": 10,
  "username": "admin",
  "status": 1
}
```

### 7.8 认证与授权的区别

| 阶段 | 关注点 | 本项目的实现 |
| --- | --- | --- |
| 认证 Authentication | 你是谁 | 用户名密码登录 + JWT；每次请求由 JWT Filter 恢复身份 |
| 授权 Authorization | 你能做什么 | URL 级别 `authenticated()` + 方法级 `@PreAuthorize` |
| 权限来源 | 权限数据在哪里 | 数据库 `sys_menu.permission`，经角色关联到用户 |
| 密码安全 | 密码如何保存 | BCrypt 单向哈希，绝不返回明文 |
| 状态管理 | Session 还是 Token | 无状态 Session，Bearer Token |

## 8. 练习建议

1. 用 `demo` 登录并访问 `/api/users`，观察 403，再用 `admin` 登录观察 200。
2. 新建一个角色，只分配 `system:user:list`，绑定给新用户，验证其只能查用户不能新增用户。
3. 修改角色的菜单关联，不重新登录，直接再次请求，验证权限即时生效。
4. 给 `sys_menu` 增加一个按钮权限，并在对应 Controller 方法上添加 `@PreAuthorize`。
5. 打开 MyBatis-Plus SQL 日志，观察分页 COUNT 查询、LIMIT 查询和逻辑删除 SQL。
6. 在 Nacos 控制台修改 `jwt.expiration-ms`，验证配置刷新与 Token 过期行为。

## 9. 常见问题

**Q：应用启动很慢或日志提示 Nacos 连接失败？**

A：检查 `NACOS_SERVER_ADDR` 与 Docker 端口映射。Nacos 不可达时应用会降级到本地配置，但会有一段连接超时时间。

**Q：接口返回 401？**

A：检查是否携带 `Authorization: Bearer <token>`，以及 Token 是否过期或密钥是否变更。

**Q：接口返回 403？**

A：说明已登录但权限不足。用 `admin` 登录调用 `/api/auth/me` 查看 `permissions`，确认是否包含接口要求的权限标识。

**Q：数据库表不存在？**

A：确认 Docker Desktop 已启动且 MySQL 容器正常运行；首次启动卷才会执行 `sql/init.sql`。如需重新初始化，执行 `docker compose down -v` 后重新启动。

**Q：Docker CLI 可用但 `docker compose up -d` 报连接失败？**

A：当前本机确实出现了该情况，原因是 Docker Desktop 守护进程未启动。打开 Docker Desktop，等待引擎运行后重试即可。
