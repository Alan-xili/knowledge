# 知忆 AI 双端最小可运行验证计划

版本：V1，计划状态  日期：2026-12-09  
目的：在编写大规模业务功能前，用尽可能小的 Tauri 2 工程确认 Windows 与 Android 的构建、React、SQLite、文件选择器和 Android 安装链路可用。本文定义执行方法和证据字段，不代表测试已经执行。

## 1. 通过门槛

只有以下各项在真实环境运行成功并有可检查证据，才记录“通过”：

- Windows：Tauri 2 启动、React 页面显示、SQLite 建库/写入/读取、系统文件选择器返回所选文件。
- Android：Tauri 2 Android 初始化、Debug APK 成功构建、APK 安装到模拟器或真机并启动、React 页面显示、SQLite 建库/写入/读取、Android 系统文件选择器返回所选文件。
- 两端重启后仍读取到之前写入的验证记录，说明数据库不在临时内存目录。
- 保存实际命令输出、依赖/SDK 版本、设备信息和截屏/录屏路径；无证据不算通过。

## 2. 最小测试应用

临时页面只含品牌标题“知忆 AI”、一条平台/构建信息、SQLite 计数/文本读写按钮、文件选择按钮，以及结果/错误文字。只建一张 `validation_notes` 表（id、message、created_at）并使用 SQLite 事务插入一行后查询。不得把这份验证页面当作已完成产品页面或业务功能。

数据库访问方案在验证前先确认 Android 构建兼容：优先评估 Tauri 2 兼容的 SQLite 插件和 SQLite crate。无论采用哪种实现，都要求 Windows/Android 使用同一仓储 API、应用数据目录下的持久数据库，并确认 Android 包含正确 ABI 的 SQLite 原生库（若插件依赖原生库）。验证结果再决定正式依赖。

## 3. Windows 执行计划

前置：Node/npm、Rust MSVC、C++ Build Tools 与 Windows SDK 已安装；项目本地锁定 Tauri CLI 和依赖。

1. 初始化最小 Tauri 2 + React + TypeScript 工程；记录 `node --version`、`npm --version`、`rustc --version`、`cargo --version`、Tauri CLI、Rust crate 和 Windows build tools/SDK 版本。
2. 用开发命令启动桌面应用；确认 WebView 显示 React 标题和平台信息，检查终端无启动错误。
3. 通过真实 Tauri 命令打开 SQLite 数据库，创建表、事务插入固定测试字符串，再查询并在页面展示结果。
4. 关闭应用再启动，查询到相同记录；通过文件系统路径只记录数据库所在应用数据目录，不复制/公开用户数据。
5. 点击文件选择按钮，选择一张无敏感信息的本地测试文本文件；显示选中文件名和可读文本/元数据，取消选择应安全返回。
6. 记录运行退出码、结果、错误和证据位置。

## 4. Android 执行计划

前置：Android Studio、SDK、Build Tools、Command-line Tools、NDK、JDK、Android Rust targets 和 Tauri Android 工具均可用；Android Emulator 或开发者已授权的真机可用。

1. 将同一工程初始化为 Tauri Android 工程，记录 Tauri、Gradle Wrapper、Android Gradle Plugin、JDK、SDK Platform、Build Tools、NDK 和 Rust target 版本。
2. 使用 Tauri Android 构建流程生成 Debug APK；保留完整命令、耗时、退出码和 APK 路径/文件哈希。
3. 在模拟器或真机安装 APK，启动应用并确认 React 标题和平台信息显示正常；记录设备型号/API 级别或模拟器配置。
4. 执行同一 SQLite 建库、事务插入、查询和重启复读步骤。确认路径位于应用私有数据目录，而非临时目录。
5. 打开系统文件选择器，选择测试文件；确认权限由系统选择器授予且应用可读取。另测取消、拒绝和再次选择。
6. 检查 logcat、Gradle 和 Rust 输出中没有崩溃及密钥/个人文件内容。

Android 文件选择器通常以系统文档选择器返回 URI。正式实现须验证 URI 授权能否跨异步 AI 生成持续有效；如不能，则在用户选择后立即复制到应用私有目录，并对取消/失败清理临时副本。

## 5. 结果记录表

完成实际执行后填写；空白即未测。不得预填“通过”。

| 项目 | 实际结果 | 证据 |
|---|---|---|
| Windows Tauri/React 启动 | 未测 | 命令、退出码、截图路径： |
| Windows SQLite 建库/写入/读取 | 未测 | 查询结果、重启复读、数据库目录： |
| Windows 文件选择器 | 未测 | 文件类型、取消/成功结果： |
| Android 工程初始化与 APK 构建 | 未测 | 命令、依赖版本、APK 哈希： |
| Android 安装与启动 | 未测 | 设备/API 级别、安装结果、截图： |
| Android SQLite 建库/写入/读取 | 未测 | 查询结果、重启复读： |
| Android 文件选择器 | 未测 | 设备、授权和取消结果： |
| 日志/敏感信息检查 | 未测 | 检查方法与结果： |

## 6. 失败处理与后续决策

- 构建失败：保留首个完整错误、环境版本和最小复现；先解决工具链或依赖兼容问题，不扩展业务范围。
- 数据库失败：替换/调整插件或 driver 后重跑两端同一用例；不得仅凭 Windows 通过推断 Android 通过。
- 文件选择失败：记录桌面路径与 Android URI 差异，调整平台适配接口，重测授权取消和异步读取。
- 安装失败：记录签名/ABI/最低 API/SDK 原因；构建成功不等同安装成功。
- 每次修复只在实际重跑后更新结果表。结果通过后，将锁定版本写入 README、锁文件和测试报告，再进入业务开发。

## 7. 当前真实状态

截至设计文档日期，Node/npm、Rust/Cargo、Windows C++ Build Tools、Android Studio/SDK、Java/Gradle 等环境尚不齐备。本计划的所有平台运行项目均为“未测”；没有生成 APK，也没有安装应用。
