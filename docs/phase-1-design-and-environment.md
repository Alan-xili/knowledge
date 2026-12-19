# 知忆 AI 第一阶段：环境检查与产品设计

检查日期：2026-12-09（Asia/Shanghai）  
项目阶段：第一阶段，环境检查和产品设计  
范围：只记录环境、方案和实施计划；尚未搭建 Tauri 工程，也未实现业务功能。

## 1. 环境检查报告

### 1.1 检查结果

| 项目 | 检查结果 | 说明 |
|---|---|---|
| Windows | 可用，64 位；系统信息返回 Windows 10 Home China，Build 26100 | 产品名称与 26100 版本号存在不一致，安装前请运行 `winver` 确认显示名称和版本；Build 26100 常见于 Windows 11 24H2。 |
| 磁盘 | C 盘约 258.6 GB 可用、141.4 GB 已用 | 空间足够安装当前工具链；Android SDK/NDK 和构建缓存仍会占用数十 GB，安装时留意目标路径。 |
| Node.js | 发现 v24.22.3 | 路径位于 Codex 私有运行时缓存，不是独立项目环境；建议安装 Node.js 22 LTS 并确认 npm 可用。 |
| npm | 未发现 | 当前 Node 所在目录也没有 npm/npx；需要随 Node.js 安装。 |
| Git | 发现 2.56.0.windows.4 | 路径位于 Codex 私有运行时；建议安装 Git for Windows，使终端和 GitHub 操作可独立使用。 |
| Rust / Cargo / rustup | 未发现 | 需要安装 Rust MSVC 工具链。 |
| Tauri CLI | 未发现 | 后续作为项目本地 npm 依赖安装；Rust 侧通过 Tauri 插件依赖构建。 |
| Visual Studio C++ Build Tools | 未发现已注册的 VS 2022 安装 | Tauri Windows 构建需要 MSVC C++ 编译工具和 Windows SDK。 |
| Android Studio | 未发现常见安装目录或命令 | 需要安装。 |
| Android SDK / adb / sdkmanager | 未发现，`ANDROID_HOME` 与 `ANDROID_SDK_ROOT` 未设置 | 需要通过 Android Studio 安装 SDK，并配置环境变量。 |
| Java / Gradle | 未发现系统命令 | 安装 Android Studio 后使用其捆绑的 JDK；项目构建使用 Gradle Wrapper，不要求单独安装全局 Gradle。 |
| OpenAI API | 未发现 `OPENAI_API_KEY` 环境变量 | 检查只确认变量是否存在，没有读取或输出密钥值；系统安全存储未检查。当前不能进行真实 API 连通性测试。 |
| 项目目录 | 初始为空；目前尚无 Git 仓库 | 未发现 `AGENTS.md` 或现有代码；课程交付条件已按当前对话整理到验收表。正式开发前初始化 Git 仓库并建立忽略规则。 |

### 1.2 结论

目前适合进行需求设计和资料准备，还不具备本机编译 Windows 或 Android 应用的开发条件。应先安装 Node.js/npm、Git、Rust、Visual Studio C++ Build Tools、Android Studio 与 Android SDK。OpenAI API Key 不影响本阶段设计；开始真实 AI 联调前，再由你在应用设置页输入密钥并保存到系统安全存储。密钥不会写进源码、Git 仓库或普通配置文件。

这次检查只验证本机命令、常见安装目录和环境变量状态，没有调用 OpenAI API，也没有读取凭据管理器里的秘密。

## 2. 建议安装清单与操作步骤

使用厂商官方网站下载当前稳定版。下载页面会随时间更新，安装时以官方页面显示的稳定版为准。

### 2.1 确认 Windows 版本和磁盘空间

1. 按 `Win + R`，输入 `winver`，记录 Windows 版本和版本号。
2. 打开“设置 → 系统 → 存储”，确认系统盘至少有约 20 GB 可用空间；Android SDK、NDK 和构建缓存会占用较多空间。
3. 如果是受学校管理的设备，确认当前账户有安装软件和修改用户环境变量的权限。

### 2.2 安装 Node.js、npm 和 Git

1. 从 [Node.js 下载页](https://nodejs.org/en/download) 安装 Node.js 22 LTS Windows x64 安装包。保留安装器中的 npm 和“加入 PATH”选项。
2. 从 [Git for Windows](https://git-scm.com/download/win) 安装 64 位版本。安装器可使用默认选项；如询问默认分支名，选择 `main`。
3. 完成后关闭并重新打开 PowerShell，执行：

   ```powershell
   node --version
   npm --version
   git --version
   ```

   应能分别显示 Node、npm 和 Git 的版本。Node 22 LTS 用于项目依赖和前端构建；项目 Tauri CLI 将固定在项目依赖中，避免依赖 Codex 私有环境。

### 2.3 安装 Windows 原生构建工具

1. 从 [Visual Studio 下载页](https://visualstudio.microsoft.com/downloads/)安装 Visual Studio 2022 Build Tools。
2. 在安装器“工作负载”中勾选“使用 C++ 的桌面开发（Desktop development with C++）”。
3. 确认包含 MSVC v143 C++ x64/x86 生成工具、Windows 10/11 SDK、C++ CMake 工具。安装后重启 PowerShell；如果安装器要求重启 Windows，按提示重启。

这是 Rust 的 Windows MSVC 目标编译 Tauri 桌面程序所需的系统工具。完整 Visual Studio IDE 不是必需项。

### 2.4 安装 Rust

1. 从 [Rust 官方安装页](https://www.rust-lang.org/tools/install)下载安装 `rustup-init.exe`。
2. 选择默认安装，使用 `stable-x86_64-pc-windows-msvc` 工具链。
3. 重新打开 PowerShell，执行：

   ```powershell
   rustup --version
   rustc --version
   cargo --version
   rustup show
   ```

4. 后续 Android 构建阶段再为 Rust 增加 Android 目标，不必在设计阶段先改动系统配置。

### 2.5 安装 Android Studio、SDK、NDK 和 Java

1. 从 [Android Studio 官方页](https://developer.android.com/studio)下载并安装稳定版。首次启动按 Setup Wizard 安装 Android SDK、Android SDK Platform-Tools、Android SDK Build-Tools、Android SDK Command-line Tools 和 Android Emulator（若使用模拟器）。
2. 打开 Android Studio 的 **Tools → SDK Manager**：
   - 在 **SDK Platforms** 安装一个当前稳定的 Android SDK Platform（项目启动时选定并记录具体 API 级别）。
   - 在 **SDK Tools** 勾选 Android SDK Platform-Tools、Android SDK Build-Tools、Android SDK Command-line Tools (latest)、NDK (Side by side)。
3. 在 Android Studio 的 **File → Settings → Languages & Frameworks → Android SDK** 查看 SDK 路径，通常是 `%LOCALAPPDATA%\Android\Sdk`。
4. Android Studio 自带 JBR（Java Runtime）。后续在项目终端配置 `JAVA_HOME` 指向 Android Studio 的 `jbr` 目录；若该目录不适用于 Gradle 构建，则安装并使用 JDK 17。无需安装全局 Gradle，Tauri Android 工程使用 Gradle Wrapper。
5. 接受 Android SDK licenses。项目正式创建后按 Tauri 2 官方 Android 指南初始化 Android 工程，并添加所需 Rust Android targets；届时根据安装的 NDK 版本精确设置 `NDK_HOME`。
6. 如果有 Android 真机用于验收，打开手机开发者选项和 USB 调试，连接后执行 `adb devices` 并在手机上确认授权。也可通过 Android Studio 建立模拟器。

环境变量将在正式开发阶段按实际安装路径配置，预期至少包括：

```text
ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk
ANDROID_SDK_ROOT=%LOCALAPPDATA%\Android\Sdk
JAVA_HOME=<Android Studio 安装目录>\jbr
NDK_HOME=%ANDROID_HOME%\ndk\<已安装的 NDK 版本>
```

并将 `%ANDROID_HOME%\platform-tools`、`%ANDROID_HOME%\cmdline-tools\latest\bin`、`%JAVA_HOME%\bin` 和 `%USERPROFILE%\.cargo\bin` 加入用户 PATH。不要照抄未核实的 NDK 版本号；Android Studio 安装后再按实际目录填入。

### 2.6 Tauri CLI 和项目依赖

Tauri CLI 当前不需要全局安装。建立项目后将使用 npm 把 `@tauri-apps/cli` 固定为本地开发依赖，并在 `package.json` 提供脚本。这样 Windows 构建和 Android 初始化都能使用项目锁定的版本。正式开发时还需按 Tauri 2 官方指南运行 Android 初始化步骤，并记录 Tauri、Rust、Android Gradle Plugin 和 SDK 版本。

### 2.7 OpenAI API 配置条件

1. 需要可用的 OpenAI API 项目和计费设置，以及一个具备 Responses API 和图像输入能力的模型。模型名作为用户可配置项，不写死为永远有效的特定型号。
2. Windows 采用 Windows Credential Manager，凭据由 Windows DPAPI 保护；Android 采用 Android Keystore 生成/保护的 AES-GCM 主密钥，由原生安全存储适配器加密保存 API Key。前端只请求 Rust 命令“保存密钥/调用 AI”，密钥只在原生层读取并附加到 HTTPS 请求中。Android 原生桥接及重装行为须先通过双端最小验证。
3. API Key 不写 SQLite，也不得进入日志、数据库备份、源码、GitHub、截图、课程报告或 APK。不要将密钥发给我或写进会提交的 `.env`。真实 API 测试由应用设置页发起，只显示连接结果和可读错误，不回显密钥。
4. 由于当前未配置可见的 API 环境变量且本阶段不请求密钥，API 状态为“尚未实测”。

## 3. 产品结构

### 3.1 功能结构图

```mermaid
mindmap
  root((知忆 AI))
    学习工作台
      知识卡总数
      今日待复习
      连续学习天数
      掌握率
      学习趋势
      快速开始
    AI知识生成
      图片导入
      PDF导入
      文本输入
      来源预览与编辑
      AI提取知识点
      结构化知识卡
      记忆提示与自测题
      预览修改与确认保存
    我的知识库
      卡片列表与详情
      课程分类
      标签管理
      搜索与筛选
      收藏
      修改与删除
    智能复习
      今日复习
      随机抽卡
      选择题
      填空题
      简答题
      自评与AI评价
      错题回顾
    学习统计
      每日复习次数
      答题正确率
      掌握率
      趋势图
      薄弱知识点
    设置与帮助
      API密钥与模型
      连接测试
      数据备份与恢复
      使用说明
      关于
```

### 3.2 导航和页面清单

| 页面 | 核心内容与操作 | Windows 布局 | Android 布局 |
|---|---|---|---|
| 学习工作台 | 欢迎语、云朵吉祥物、四项学习摘要、趋势图、今日待办、快速生成/复习 | 左侧固定导航；右侧卡片网格和趋势区 | 顶部欢迎区；摘要横向滚动卡片；下方趋势和待办；底部导航 |
| AI 知识生成 | 选择图片/PDF/文本，查看来源，填写课程与标签，开始生成 | 工作区左右两栏：资料与选项、生成状态/预览 | 分步流程：导入 → 课程选项 → 生成 → 预览；支持系统文件选择器 |
| 生成结果预览 | 可编辑标题、解释、提示、问题、选项和答案；逐卡确认后保存 | 可编辑卡片列表，右侧详情编辑器 | 单卡编辑页，卡片间滑动或列表切换，底部“保存到知识库” |
| 知识库 | 搜索、课程/标签/收藏筛选，卡片创建、编辑、删除 | 搜索栏和筛选栏在上，列表/详情双栏 | 搜索栏、筛选抽屉、卡片列表，详情独立页面 |
| 课程与标签管理 | 新建、改名、删除；删除前提示关联卡片处理方式 | 设置式列表和编辑弹窗 | 列表页与底部弹窗表单 |
| 卡片详情/编辑 | 内容、记忆提示、题目、来源、课程、标签、收藏 | 详情面板或全页编辑器 | 全屏详情，明确的编辑和收藏入口 |
| 复习入口 | 今日队列、随机抽卡、题型/课程选择、开始复习 | 面板式选项和任务列表 | 卡片式入口和简短配置页 |
| 复习答题 | 显示问题、回答区、揭示答案/提交、AI 简答评价、自评掌握度 | 中央专注答题卡，快捷键可后续增加 | 单列答题，按钮适配拇指，答案区随键盘滚动 |
| 复习总结 | 正确率、用时、掌握变化、错题清单、再练一次 | 摘要卡片 + 明细表 | 纵向摘要卡片 + 错题列表 |
| 学习统计 | 每日次数、正确率、掌握率、趋势、薄弱点 | Recharts 周/月视图和可筛选列表 | 简化图表、周期切换和薄弱点卡片 |
| 设置 | API 设置/测试、备份恢复、说明、关于、数据目录说明 | 分组侧栏与设置面板 | 分组列表，逐项详情页 |
| API 设置 | 密钥输入、保存/删除、模型名称、连接测试和错误说明 | 密钥遮罩输入与状态提示 | 系统安全键盘输入、遮罩和状态提示 |
| 备份与恢复 | 导出数据库副本、选择备份恢复、覆盖前确认 | 文件保存/打开对话框 | 系统文档选择器、恢复前确认 |
| 使用说明与关于 | 新手流程、隐私/数据位置、版本和许可信息 | 文档式页面 | 简短章节与版本页 |

## 4. UI 原型方案

### 4.1 视觉规范

- 背景：奶油白 `#FFF9EF`；内容面板：白色 `#FFFFFF`。
- 主辅助色：薄荷绿 `#A8DCC7`；深色文字用柔和森林绿 `#315B4C`。
- 点缀色：淡紫 `#DCCFF4`、浅蓝 `#CDE7F3`、暖杏 `#F6D7B8`。
- 文字：标题使用清晰的圆润无衬线字体；正文保持高对比度和舒适行距，避免大面积浅色文字。
- 形状：卡片圆角约 16–22 px，按钮圆角约 12 px，阴影轻且低对比；信息层级靠留白和字号，不靠重边框。
- 插画：自绘/原创“小云朵抱着一本书”作为工作台欢迎插画、空状态和生成成功点缀。主导航图标采用简洁线性图标；吉祥物不铺满每个页面。
- 动效：导航选中、卡片出现、完成状态使用 150–220 ms 淡入/轻微位移；遵从系统减少动态效果偏好，不用持续漂浮或干扰答题的动画。
- 可用性：Android 主要触控区域至少 48×48 dp；键盘焦点可见；颜色不单独承担状态表达；错误信息说明原因和下一步。Windows 缩放与窄窗口重排按 4.5 节验收。

### 4.2 Windows 工作台低保真布局

```text
┌──────────────────────────────────────────────────────────────────────┐
│ 知忆 AI   学习工作台                                      搜索  设置 │
├────────────────┬─────────────────────────────────────────────────────┤
│ ☁ 知忆 AI      │ 早上好，今天也来积累一点点             [抱书小云朵] │
│                │                                                     │
│ ▣ 工作台       │ [知识卡 128] [今日复习 12] [学习 8 天] [掌握率 76%] │
│ ✦ AI 生成      │                                                     │
│ ▤ 知识库       │ ┌──────────────────────┐ ┌──────────────────────┐ │
│ ◷ 智能复习     │ │ 近 7 天学习趋势       │ │ 今日待复习           │ │
│ ◌ 学习统计     │ │       柔和面积/折线图 │ │ 12 张卡片   [开始复习]│
│                │ └──────────────────────┘ └──────────────────────┘ │
│                │ 最近学习                              [生成知识卡] │
│                │ [课程卡片] [课程卡片] [最近卡片]                  │
│ 版本与帮助     │                                                     │
└────────────────┴─────────────────────────────────────────────────────┘
```

### 4.3 Android 工作台低保真布局

```text
┌──────────────────────────┐
│ ☁ 知忆 AI          ⚙     │
│ 早上好，继续轻松复习吧   │
│       [抱书小云朵]       │
│ [知识卡 128] [待复习 12] │
│ [学习 8 天]  [掌握率 76%]│
│ ┌──────────────────────┐ │
│ │ 本周学习趋势   迷你图 │ │
│ └──────────────────────┘ │
│ 今日任务          查看全部│
│ ○ 离散数学 · 5 张       │
│ ○ 数据结构 · 7 张       │
│ [开始复习]              │
│ 最近学习 / 快速生成     │
├──────────────────────────┤
│ 工作台  生成  知识库  复习│
└──────────────────────────┘
```

### 4.4 页面交互和状态要求

- 所有列表提供加载中、空状态、搜索无结果、错误/重试状态。
- AI 生成过程显示阶段和可取消状态；失败时保留资料、解释原因并提供重试。离开页面前提醒未保存的编辑。
- AI 生成内容先在草稿中预览和编辑；用户按“保存到知识库”后才写入知识卡与题目表。
- 删除卡片、课程或恢复备份前二次确认；收藏与掌握状态需要即时可见的反馈。
- 手机端适配安全区域、系统返回、虚拟键盘和窄屏；桌面端适配窗口缩放与键盘操作。

### 4.5 吉祥物状态、生成反馈与跨端尺寸规范

- **陪伴状态**：小云朵抱书微笑，用于工作台欢迎区和一般空白留白，尺寸克制，不遮挡数据。
- **思考状态**：小云朵翻开书本，旁边出现缓慢旋转的小星点或短句提示；用于 AI 生成等待。动画不闪烁、不持续弹跳，尊重系统减少动态效果设置，并提供可读的阶段文字和取消按钮。
- **鼓励状态**：小云朵举起书本或轻轻庆祝，用于成功生成、保存或完成复习；使用短暂淡入/轻微缩放和明确文字反馈，不用音效、烟花或游戏化奖励。
- **等待反馈**：显示“正在读取资料 / 正在整理知识点 / 正在生成自测题”等真实阶段；只有确实进入相应阶段才显示。等待时间较长时保留页面可读性与取消入口。
- **成功反馈**：显示成功数量、可编辑/保存入口和轻柔确认动效；不会在未经确认时暗示已保存。
- **失败反馈**：小云朵抱着合上的书本并显示原因、重试或改用文本按钮；原资料和草稿保留。插画不能取代文字错误说明。
- **空状态插画**：新用户工作台、空知识库、无搜索结果、无复习任务和无统计数据分别设计简洁场景；附带明确下一步动作，不显示伪造数据。
- **Android 触控**：主要点击区域至少 48×48 dp，图标间保留可辨间距；表单在软键盘弹出时可滚动到焦点；底部导航避开系统手势安全区；不依赖悬停操作。
- **Windows 缩放**：适配 1280×720 至 1920×1080 常见窗口；窗口缩至 960×640 时保留导航、标题和主要动作；系统 100%/125%/150% 显示缩放与窗口拖动缩放均不截断关键内容。极窄窗口将双栏折为单栏，侧边栏可收起。
- **风格边界**：插画线条、色彩和轻动效用于降低压力；字号层级、数据准确度和操作反馈仍维持专业学习软件标准，避免儿童字体、积分闯关和高饱和装饰。

### 4.6 密钥配置的产品边界

本项目当前定位为个人本地使用：用户在自己的安装实例中输入自己的 API Key，费用和用量由该用户的 OpenAI 项目承担。Windows 凭据由 Windows Credential Manager/DPAPI 保护；Android 密钥由 Android Keystore 保护的加密存储保存。项目源码、SQLite、备份和安装包不包含个人密钥。

未来若面向多人分发，不能把开发者个人 Key 放进安装包或 APK：静态资源、反编译产物或运行时都可能暴露密钥，所有用户还会共用开发者额度与费用。可选产品方案是 BYOK（每位用户自行配置密钥）或有认证、额度限制、滥用防护和计费监控的服务端代理。服务端代理需要另行设计服务端凭据、隐私告知与运维，本地应用架构不等于多人密钥管理方案。

## 5. 数据库关系设计

SQLite 数据库由 Tauri 原生层访问。数据库文件放在 Tauri 应用数据目录下，由操作系统为 Windows 和 Android 返回平台适配路径；不硬编码桌面路径或 Android 私有目录。所有时间存 UTC ISO-8601 字符串或 Unix 毫秒，界面按本地时区显示。每个连接启用外键约束；结构变更通过按序号执行、可审计的数据库迁移完成。用户删除卡片只做软删除，复习历史保持追加且不级联删除。字段、外键和删除策略见 [database-design-v2.md](database-design-v2.md)。

### 5.1 ER 关系图

```mermaid
erDiagram
  SOURCES ||--o{ KNOWLEDGE_CARDS : yields
  SOURCES ||--o{ GENERATION_JOBS : input
  KNOWLEDGE_CARDS ||--o{ QUESTIONS : has
  KNOWLEDGE_CARDS ||--o{ REVIEW_RECORDS : reviewed_in
  GENERATION_JOBS ||--o{ KNOWLEDGE_CARDS : generates
  COURSES ||--o{ KNOWLEDGE_CARDS : groups
  KNOWLEDGE_CARDS ||--o{ CARD_TAGS : labeled
  TAGS ||--o{ CARD_TAGS : labels

  SOURCES {
    TEXT id PK
    TEXT kind
    TEXT title
    TEXT file_path
    TEXT content_text
    TEXT content_hash
    TEXT status
    TEXT created_at
    TEXT updated_at
  }
  COURSES {
    TEXT id PK
    TEXT name UK
    TEXT color
    TEXT created_at
    TEXT updated_at
  }
  KNOWLEDGE_CARDS {
    TEXT id PK
    TEXT source_id FK
    TEXT generation_id FK
    INTEGER generation_item_index
    TEXT course_id FK
    TEXT title
    TEXT explanation
    TEXT memory_tip
    INTEGER mastery
    INTEGER favorite
    TEXT next_review_at
    TEXT deleted_at
    TEXT created_at
    TEXT updated_at
  }
  QUESTIONS {
    TEXT id PK
    TEXT card_id FK
    TEXT type
    TEXT stem
    TEXT options_json
    TEXT answer
    TEXT explanation
    TEXT deleted_at
    TEXT created_at
    TEXT updated_at
  }
  REVIEW_RECORDS {
    TEXT id PK
    TEXT card_id FK
    TEXT question_id FK
    TEXT mode
    TEXT user_answer
    INTEGER correct
    INTEGER self_rating
    TEXT ai_feedback
    TEXT card_title_snapshot
    TEXT question_stem_snapshot
    TEXT expected_answer_snapshot
    INTEGER duration_ms
    TEXT reviewed_at
    TEXT created_at
    TEXT updated_at
  }
  TAGS {
    TEXT id PK
    TEXT name UK
    TEXT created_at
    TEXT updated_at
  }
  CARD_TAGS {
    TEXT card_id PK, FK
    TEXT tag_id PK, FK
    TEXT created_at
  }
  GENERATION_JOBS {
    TEXT generation_id PK
    TEXT source_id FK
    TEXT status
    TEXT result_json
    TEXT saved_at
    TEXT created_at
    TEXT updated_at
  }
```

### 5.2 表字段和约束

| 表 | 关键字段与用途 | 约束和索引 |
|---|---|---|
| `sources` | `id`、`kind`（image/pdf/text）、`title`、可选相对文件路径、导入文本、内容哈希、处理状态、时间戳、`deleted_at` | 主键；索引 `created_at`、`content_hash`。相同哈希导入时提示已有来源并让用户查看/继续；不静默覆盖。 |
| `courses` | 课程名称、颜色、创建/更新时间 | 主键；课程名唯一；更新时间索引。删除课程时卡片 `course_id` 置空。 |
| `knowledge_cards` | 来源/课程外键、标题、解释、记忆提示、掌握程度 0–5、收藏、下次复习时间、`deleted_at`、时间戳 | 主键；来源删除采用 `SET NULL`；课程删除采用 `SET NULL`；软删除不物理删除行。索引课程、掌握度、收藏、下次复习、更新时间和 `deleted_at`。 |
| `questions` | 卡片外键、题型（choice/fill/short）、题干、选项 JSON、参考答案、解释、`deleted_at`、时间戳 | 主键；卡片外键 `ON DELETE RESTRICT`；与卡片同事务软删除；索引 `card_id`、题型、删除状态。 |
| `review_records` | 卡片/题目外键、复习模式、回答、正误、自评、AI 反馈、耗时、复习时间、卡片标题/题干/答案快照 | 主键；卡片外键 `ON DELETE RESTRICT`，题目外键 `ON DELETE RESTRICT`；复习记录只追加，不级联删除。快照支持题目日后编辑时仍显示当时语境。 |
| `tags` | 标签名、时间戳 | 主键；名称唯一并按规范化名称搜索。 |
| `card_tags` | 卡片与标签关联 | 复合主键；卡片软删除时同事务移除关联；标签物理删除时仅删除关联行，卡片保留；反向索引 `tag_id`。 |
| `generation_jobs` | `generation_id`、来源外键、请求指纹、任务状态、尝试次数、结果草稿、错误类型、取消时间、保存时间、时间戳 | 主键 `generation_id`；来源 `ON DELETE RESTRICT`；前端一次用户操作创建稳定请求标识，重复传输复用该标识；一项任务可生成多张卡片。详见 AI 任务状态机。 |

### 5.3 数据行为

- 课程、标签、来源和知识卡支持新增/读取/修改/删除；知识卡和来源采用软删除。删除课程在一个事务中将关联卡片 `course_id` 设为 `NULL`；删除标签移除关联行而不影响知识卡。
- 搜索 MVP 使用 SQLite `LIKE` 对标题、解释和提示进行关键词匹配；中文词语切分/全文检索增强作为后续评估项，避免误把英文 FTS 分词效果当成中文搜索能力。
- 复习记录只追加不覆盖，不因卡片/题目软删除而删除；复习记录保存必要的内容快照。已有关联记录的卡片和题目禁止物理删除（`RESTRICT`），与卡片相连的问题和卡片采用同一事务软删除/恢复。学习统计通过复习记录聚合计算；卡片掌握度由近期自评和答题表现更新，并记录可解释规则。
- 每个业务事务开启、提交或回滚必须由仓储层显式管理。外键违规、生成结果部分写入、备份恢复校验失败均整体回滚。迁移使用 `schema_migrations` 记录已执行版本，启动时顺序应用尚未执行的迁移；迁移前备份并验证兼容性。
- 备份导出一致的 SQLite 副本，恢复前验证 schema 版本并进行可恢复性检查；API 密钥不进入数据库备份。
- 通过数据库版本表管理迁移；外键、索引、`created_at` 与 `updated_at` 对所有业务表生效。

## 6. AI 处理流程

### 6.1 流程图

```mermaid
flowchart TD
  A[选择图片 PDF 或文本] --> B[计算来源哈希并检查重复导入]
  B -->|重复| B1[提示已有来源并允许查看或继续]
  B -->|新来源或用户继续| B2[创建来源草稿和 generation_id]
  B1 --> C{输入校验}
  B2 --> C
  C -->|失败| C1[提示格式 大小或权限原因并保留输入]
  C -->|通过| D[前端调用 Tauri 原生命令]
  D --> E[原生层读取平台安全存储中的密钥]
  E --> F[构造 Responses API 请求]
  F --> G{输入类型}
  G -->|文本| G1[文本内容]
  G -->|图片| G2[图像输入与文本指令]
  G -->|PDF| G3[受支持的 PDF 文件输入或本地提取文本]
  G1 --> H[请求结构化 JSON 输出]
  G2 --> H
  G3 --> H
  H --> I{HTTP 与模型响应成功?}
  I -->|否| I1[记录失败状态 原输入保留 网络错误可有限重试]
  D --> X[用户取消]
  X --> X1[取消令牌中断本地请求并标记 cancelled]
  I -->|是| J[JSON Schema 解析与运行时字段校验]
  J --> K{校验通过?}
  K -->|否| K1[记录可诊断错误 限次修复/重试 保留原输入]
  K -->|是| L[编辑预览草稿]
  L --> M{用户确认保存?}
  M -->|否| M1[继续编辑或丢弃草稿]
  M -->|是| N[以 generation_id 作幂等键 SQLite 事务写来源 知识卡和题目]
  N --> O[刷新知识库与工作台]
```

### 6.2 AI 模块边界和数据契约

- 前端只调用窄接口，例如 `generate_knowledge(sourceId, options)`、`grade_short_answer(questionId, answer)` 和 `analyze_weak_topics(range)`；原生层负责凭据、HTTP、限时、响应解析和可诊断日志。
- Responses API 适配器集中处理模型、文本/图片/PDF 输入差异。PDF 的最终实现应按所选模型/API 的官方输入能力确认；MVP 对无法可靠读取的扫描件明确提示，不能假装已识别。
- 知识卡结构至少包括：标题、知识解释、记忆提示、标签建议、课程建议和关联自测题。自测题结构包括类型、题干、选项（适用时）、正确答案和解释。
- 对模型使用 JSON Schema / Structured Outputs 限定字段、枚举和必填项；返回后仍做长度、空值、题型对应选项和答案范围校验。数据库只接收经过验证且用户确认的草稿。
- 简答评价输出：是否正确/部分正确、分数或掌握建议、具体反馈、参考答案差异。薄弱点分析只基于本地复习记录和必要的匿名化摘要；发送前说明会传给 OpenAI 的内容。
- 不将整库或无关个人资料上传。调用失败保留源文件与文本、显示阶段和可理解错误，允许重试或改用文本方式。日志不得记录密钥、完整授权头或不必要的原文。
- 每次用户主动发起生成创建 UUID `generation_id`，状态为 `queued`、`validating`、`running`、`retry_wait`、`succeeded`、`failed`、`cancel_requested`、`cancelled`、`saved`。同一次按钮操作的重复传输复用此 ID；明确选择“重新生成”才创建新的 ID。状态与更新时间落入 `generation_jobs`；AI 结果在用户确认前只作为草稿保存。
- 同一 generation 的重试复用 `generation_id` 并增加 `attempt_count`；瞬时网络错误按有限次数指数退避并加入抖动，认证/输入/结构校验错误不自动重试。再次点击生成创建新 generation 并提示可能产生新的 API 费用。
- 用户取消后取消本地 HTTP 请求并阻止草稿后续自动保存。请求一旦到达服务端，客户端不能保证服务端停止处理或不计费；如 API 支持幂等键则传入 generation 标识，但仍以本地事务防止重复入库。
- 确认保存时在单一 SQLite 事务中写入该 generation 下的多张卡片和题目，并对 `(generation_id, generation_item_index)` 设唯一约束，再更新来源状态及 `saved_at`；重复确认读取已保存结果，不再插入第二份卡片。事务失败则全部回滚并保留可重试草稿。

## 7. Windows 与 Android 双端架构

```mermaid
flowchart TB
  subgraph Shared[共享 React + TypeScript]
    UI[页面与共享 UI 组件]
    Domain[业务状态与表单校验]
    Types[领域类型与 AI Schema]
    Charts[Recharts 统计图]
  end
  subgraph Adapter[平台适配层]
    Route[平台导航与响应式布局]
    Invoke[Tauri invoke API 封装]
    Files[文件选择与分享接口]
  end
  subgraph Tauri[Tauri 2 原生层]
    Cmd[命令与权限校验]
    DB[SQLite 仓储与迁移]
    AI[Responses API 客户端]
    Secure[平台安全凭据适配器]
    FS[应用数据目录与文件操作]
  end
  UI --> Domain --> Invoke --> Cmd
  Types --> Domain
  Route --> UI
  Files --> Invoke
  Cmd --> DB
  Cmd --> AI
  AI --> Secure
  DB --> FS
  subgraph Platforms[目标平台]
    Win[Windows 安装程序]
    Android[Android APK]
  end
  Tauri --> Win
  Tauri --> Android
```

共享 React 页面、领域类型、输入校验与业务流程；通过 CSS 响应式断点和平台导航壳区分 Windows 侧边栏、Android 底部导航。平台能力统一包在 TypeScript service 中，再由 Tauri `invoke` 进入 Rust。Rust 层负责 SQLite、应用数据目录、文件读写和 Responses API。安全存储使用平台适配器：Windows 使用 Windows Credential Manager（凭据由 Windows DPAPI 保护）；Android 使用 Android Keystore 生成/保护 AES-GCM 主密钥，并由原生安全存储适配器加密 API Key。Android 的 Tauri 插件/原生桥接实现需先通过双端验证计划，确认真实读写和重装行为；SQLite 永不保存 API Key。不要让 WebView 直接拿到 API Key 或自行访问数据库。

建议目录（正式开发时落地）：

```text
src/                 React 页面、共享组件、领域逻辑
src/platform/        Tauri 命令封装、平台布局与文件选择接口
src/features/        dashboard、generate、library、review、stats、settings
src-tauri/src/       Rust 命令、SQLite、AI 客户端、安全存储
src-tauri/migrations/版本化 SQL 迁移
docs/                设计、测试、迭代、AI 使用和提交材料
```

平台差异需在首个垂直切片验证：Tauri 2 Android 插件兼容性、SQLite 插件/原生驱动的 Android 打包、密钥安全存储 Android 实现、图片/PDF 文件权限和系统选择器、离线启动与备份恢复。各项风险和缓解措施见 [technical-risk-register.md](technical-risk-register.md)。验证成功后固定依赖和最低系统版本，记录在 README 与测试报告。

正式业务功能开发前，必须先完成 [dual-platform-validation-plan.md](dual-platform-validation-plan.md) 中的最小运行验证：两端都启动 Tauri/React、SQLite 建库并读写、文件选择器工作；Android 还需成功构建 APK 并安装到模拟器或真机。测试结果以真实命令、版本和证据填写，未运行项明确写“未测”。

## 8. 三轮真实迭代计划

以下是计划，不是已完成的迭代记录。每轮完成后补充实际日期、设备/构建版本、发现问题、修改提交、重测证据和遗留项；没有真实运行证据的项目标为“未测”。

| 轮次 | 目标与主要范围 | 验收证据 | 预期测试场景 |
|---|---|---|---|
| 第 1 轮：可运行底座与本地知识库 | 建立 Tauri 双端壳、平台导航、SQLite 迁移；支持文本来源、卡片/题目 CRUD、搜索/课程/标签；可生成并恢复数据库备份 | Windows 安装/运行记录；Android APK 在模拟器或真机安装记录；数据库重启后持久化证据；CRUD 操作录屏或截图 | 首次建库、重启数据保持、关系删除、空库/搜索无结果、备份恢复、Android 文件权限、桌面缩放 |
| 第 2 轮：AI 生成与密钥安全 | 原生安全存储；Responses API 文本/图片/PDF 输入；结构化卡片与题目；草稿编辑确认；可重试错误 | API 设置连接结果（遮蔽凭据）；请求/响应 schema 验证记录；密钥不出现在源码/日志/备份；两个平台真实 AI 生成证据 | 无效 Key、网络中断、限流、超时、格式错误、图片/PDF 失败、重复重试、未确认不入库 |
| 第 3 轮：复习、统计与交付打磨 | 多题型复习、简答 AI 评分、错题和掌握度、趋势统计；完善无障碍/视觉与安装包 | Windows 安装程序与 Android APK 安装验证；三类复习流程记录；统计与数据库记录交叉核对；最终测试报告和交付文档 | 各题型正确/错误、空答案、简答边界、错题回顾、跨日统计、窄屏/键盘、安全恢复和升级迁移 |

### 迭代记录模板（每轮完成后填写）

| 字段 | 记录 |
|---|---|
| 轮次、日期、提交/版本 | 待填写 |
| 本轮目标与实际完成 | 待填写 |
| 运行平台、设备、系统版本 | 待填写 |
| 执行的测试与结果 | 待真实测试后填写 |
| 发现的问题及复现步骤 | 待填写 |
| 修复内容与验证证据 | 待填写 |
| 未解决事项与负责人 | 待填写 |

## 9. 第一阶段交付和后续课程材料

本文件提供环境报告、安装说明、产品结构、页面原型、数据库关系、AI 流程、双端架构和迭代计划。课程验收要求已按当前对话中老师给出的原始任务建立 [course-requirements-mapping.md](course-requirements-mapping.md)：包括 Windows 安装程序、Android APK、完整源码与 GitHub、三轮真实迭代、测试报告、AI 使用说明、十板块作品说明文档和三分钟以内演示脚本。当前对话明确要求作品说明含十个板块，但没有逐项列出十个标题；验收表将据已知要求逐项核验，并将十个官方板块标题列为待从课程原始附件核对的格式项，不影响目前对已知要求的追踪。

最终交付阶段还需真实生成并验收 Windows 安装程序与 Android APK、整理完整源码/GitHub 仓库、补足三轮迭代证据、测试报告、AI 使用说明、符合老师模板的 Word/PDF 作品说明和三分钟以内演示脚本。没有完成的交付或未运行的测试必须明确标记。

## 10. 第一阶段检查清单

- [x] 检查 Windows、Node/npm、Git、Rust/Tauri、Android、Java/Gradle 与 API 配置条件。
- [x] 形成软件结构、页面原型、数据库关系、AI 流程、双端架构和三轮计划。
- [x] 将文档放入项目 `docs` 文件夹。
- [x] 按当前对话中明确的课程交付要求建立验收对照表；十个官方板块标题仍待课程原始材料校核。
- [ ] 用户核对方向与范围。
- [ ] 安装所需开发工具后，重新执行环境检查并记录真实版本，之后再开始正式开发。
