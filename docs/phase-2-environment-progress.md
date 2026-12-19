# 知忆 AI 第二阶段：基础开发环境进度记录

记录日期：2026-12-09（Asia/Shanghai）  
项目路径：`D:\数智编程拍照知识点\`  
范围：Windows 环境检查、Node.js 22 LTS 与 Git for Windows 安装和命令验证；未创建业务代码。

## 1. 安装前环境检查

| 项目 | 实际结果 |
|---|---|
| Windows 版本 | Microsoft Windows 11 家庭版 中文版，版本 `10.0.26100`，Build `26100` |
| 系统架构 | 64 位操作系统；x64-based PC；处理器地址宽度 64 位 |
| C 盘 | 剩余约 258.61 GB，已用约 141.39 GB |
| D 盘 | 剩余约 241.66 GB，已用约 309.99 GB |
| Node.js 安装前 | `node` 为 Codex 私有运行时 `C:\Users\123\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe`，版本 `v24.22.3`；不是项目系统安装 |
| npm 安装前 | 系统及当前命令环境找不到 `npm` |
| Git 安装前 | `git` 为 Codex 私有运行时 `C:\Users\123\.cache\codex-runtimes\codex-primary-runtime\dependencies\native\git\cmd\git.exe`，版本 `2.56.0.windows.4`；不是独立系统安装 |
| winget | 已安装，版本 `v1.30.320` |

安装前 PATH 检查显示，系统 PATH 原先不含 Node.js 或 Git 安装目录；用户 PATH 也不含这两项。Codex 将自己的 Node 与 Git 可执行目录加入了其启动进程的 PATH，因此在初始命令中能找到它们。

## 2. 安装前包信息核验

使用 winget 精确查询包 ID 和官方发布信息，随后通过 winget 的 `winget` 源安装，没有使用来源不明的安装包。

| 工具 | winget 包 ID | 查询版本 | 发布渠道与安装器 |
|---|---|---|---|
| Node.js 22 LTS | `OpenJS.NodeJS.22` | `22.23.5` | `https://nodejs.org/dist/v22.23.5/node-v22.23.5-x64.msi`；包清单 SHA-256：`963a110509eca7e0d6cc009095ccb4117e26d59287876a056b79293ae3fef238` |
| Git for Windows | `Git.Git` | winget 显示 `2.56.1.2` | Git for Windows 官方发布仓库 `https://github.com/git-for-windows/git/releases/download/v2.56.1.windows.2/Git-2.56.1.2-64-bit.exe`；包清单 SHA-256：`4666c08263a3d9e2b2631cc27a4b4b4fac67ce9815470b8fe10219dc09bd8b1f` |

winget 对两个安装器均报告哈希校验成功。Node.js 22.23.5 是查询到的 Node.js 22 LTS 版本。

## 3. 实际安装过程

| 顺序 | 操作 | 实际结果 |
|---|---|---|
| 1 | 执行 `winget install --id OpenJS.NodeJS.22 --exact --source winget` | 安装器请求管理员权限后暂停；用户回复“已允许”；winget 最终报告 `Successfully installed` 并以退出码 0 结束 |
| 2 | 执行 `winget install --id Git.Git --exact --source winget` | 安装器请求管理员权限后暂停；用户回复“已允许”；winget 最终报告 `Successfully installed` 并以退出码 0 结束 |
| 3 | 重新读取系统与用户 PATH，并在验证进程中以系统 PATH、用户 PATH 优先刷新当前进程 PATH | 成功找到独立安装路径；无需手工修改 PATH |

两个安装步骤均在用户确认 UAC 后继续。未卸载原有软件，未改动与本项目无关的配置。安装器把 `C:\Program Files\nodejs\` 和 `C:\Program Files\Git\cmd` 加入了系统 PATH；用户 PATH 未出现 Node.js 或 Git 项。

## 4. 安装后命令验证

在刷新 PATH 的 PowerShell 进程中真实执行了要求的命令：

```powershell
node --version
npm --version
git --version
```

结果：

```text
v22.23.5
10.9.9
git version 2.56.1.windows.2
```

命令解析路径核对：

| 命令 | 当前优先解析路径 | 结果 |
|---|---|---|
| `node` | `C:\Program Files\nodejs\node.exe` | 系统安装的 Node.js 22.23.5 |
| `npm` | `C:\Program Files\nodejs\npm.ps1` / `npm.cmd` | 可用，版本 10.9.9 |
| `git` | `C:\Program Files\Git\cmd\git.exe` | 系统安装的 Git 2.56.1.windows.2 |

Codex 私有运行时里的旧 Node.js v24.22.3 和 Git 2.56.0.windows.4 仍在磁盘并可能作为后续 PATH 搜索项存在；没有卸载它们。标准新 PowerShell 进程会先解析系统安装路径。若某个已经打开的终端继续显示旧版本，关闭并重新打开该终端后再运行版本命令。

## 5. 本阶段结论与边界

- Node.js 22 LTS、npm 和 Git for Windows 已成功安装并通过命令验证。
- Windows 实际版本和架构、安装前 Codex/系统环境差异、C/D 盘剩余空间和 PATH 变化均已记录。
- 本阶段没有安装 Rust、Visual Studio C++ Build Tools、Android Studio、Android SDK、Java 或 Gradle；它们属于后续环境安装批次。
- 本阶段没有创建、修改或测试知忆 AI 业务代码，也没有连接 OpenAI API。

## 6. 后续环境批次清单

等待用户确认进入下一批环境安装后，再处理：

1. Visual Studio 2022 Build Tools：C++ 桌面开发、MSVC 和 Windows SDK。
2. Rust stable MSVC 工具链与 Cargo。
3. Android Studio、Android SDK Platform/Platform-Tools/Build-Tools/Command-line Tools、NDK 和 Android 模拟器（若需要）。
4. 确认 Android Studio 捆绑 JDK 可供 Gradle 使用；记录 `JAVA_HOME`、`ANDROID_HOME`、`ANDROID_SDK_ROOT`、`NDK_HOME` 的实际路径。
5. 重新执行版本与路径检查，然后按设计计划开始 Tauri 2 双端最小运行验证。
