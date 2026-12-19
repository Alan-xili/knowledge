# 知忆 AI 数据库设计 V2

版本：V2，承接 `phase-1-design-and-environment.md`  生成日期：2026-12-09  
范围：SQLite 表关系、生命周期、删除策略、事务和迁移。API Key 不属于数据库模型。

## 1. 设计原则

1. 卡片删除采用软删除，历史复习始终保留。
2. 复习记录只追加；更正需新增纠正记录或保留明确的更正事件，不能静默改写历史。
3. 卡片、其题目和复习记录有一致的生命周期：卡片/题目隐藏或归档不影响已产生的复习历史；有历史记录的业务实体不得物理删除。
4. 课程删除使关联卡片成为未分类；标签删除只移除关联；来源删除不删除卡片。
5. 所有复合业务操作在 SQLite 事务内执行，失败整体回滚。
6. 数据库迁移按版本顺序执行并留下记录；迁移之前备份。

## 2. ER 图

```mermaid
erDiagram
  SOURCES ||--o{ KNOWLEDGE_CARDS : source
  COURSES ||--o{ KNOWLEDGE_CARDS : classifies
  KNOWLEDGE_CARDS ||--o{ QUESTIONS : contains
  KNOWLEDGE_CARDS ||--o{ REVIEW_RECORDS : context
  QUESTIONS ||--o{ REVIEW_RECORDS : answered
  KNOWLEDGE_CARDS ||--o{ CARD_TAGS : tagged
  TAGS ||--o{ CARD_TAGS : assigned
  SOURCES ||--o{ GENERATION_JOBS : processes
  GENERATION_JOBS ||--o{ KNOWLEDGE_CARDS : persists_once
```

## 3. 表结构

业务主键统一使用 UUID 字符串；时间统一 UTC ISO-8601 或 Unix 毫秒，不混用格式。所有表含 `created_at` 和 `updated_at`；`review_records` 的 `updated_at` 仅在合规的数据修正流程中更新，普通复习写入后视为不可变。

| 表 | 核心字段 | 主要约束与用途 |
|---|---|---|
| `sources` | `id PK`, `kind`, `title`, `file_rel_path`, `content_text`, `content_hash`, `status`, `deleted_at`, 时间戳 | 来源资料。只存应用数据目录内的相对路径；唯一/索引哈希用于重复导入提示。物理删除受卡片/生成任务外键限制。 |
| `courses` | `id PK`, `name UNIQUE`, `color`, `deleted_at`, 时间戳 | 删除课程的实际动作：同事务将课程下活动卡片 `course_id = NULL`，然后软删除课程，以保留历史统计中的课程快照。 |
| `knowledge_cards` | `id PK`, `source_id FK NULL`, `course_id FK NULL`, `generation_id FK NULL`, `generation_item_index NULL`, `title`, `explanation`, `memory_tip`, `mastery CHECK 0..5`, `favorite`, `next_review_at`, `deleted_at`, `deleted_reason`, 时间戳 | `UNIQUE(generation_id, generation_item_index)` 防止同一任务的卡片重复入库，同时允许一个任务生成多张卡片。软删除后默认查询过滤 `deleted_at IS NULL`。历史复习仍关联卡片行。来源物理删除时 `source_id` 置空；课程物理删除时 `course_id` 置空。 |
| `questions` | `id PK`, `card_id FK`, `type`, `stem`, `options_json`, `answer`, `explanation`, `deleted_at`, 时间戳 | 卡片拥有的题目。删除/编辑已出过题的题目不改变旧记录快照。题目软删除随卡片软删除一并执行。 |
| `review_records` | `id PK`, `card_id FK`, `question_id FK NULL`, `mode`, `user_answer`, `correct`, `self_rating`, `ai_feedback`, `duration_ms`, `reviewed_at`, `card_title_snapshot`, `question_stem_snapshot`, `expected_answer_snapshot`, `course_name_snapshot`, `event_kind`, 时间戳 | 追加式历史与统计事实。卡片或题目行存在即可关联，软删除不影响读取；快照保证题目后续编辑后仍能解释历史。物理删除被 FK `RESTRICT` 阻止。 |
| `tags` | `id PK`, `name UNIQUE`, `deleted_at`, 时间戳 | 标签删除时软删除或物理删除标签定义，并删除关联行；卡片内容和复习记录不受影响。 |
| `card_tags` | `card_id PK/FK`, `tag_id PK/FK`, `created_at` | 多对多关联。卡片软删除同事务移除关联；标签删除只移除该标签的关联。 |
| `generation_jobs` | `generation_id PK`, `source_id FK`, `request_key UNIQUE`, `request_fingerprint`, `status`, `attempt_count`, `result_json`, `error_code`, `cancel_requested_at`, `saved_at`, 时间戳 | `request_key` 对同一用户操作的重复传输去重；用户明确重新生成时创建新 key。保存状态及 generation ID 构成入库幂等凭据。`saved_at` 表示确认保存事务已完成。失败草稿不生成重复卡片。 |
| `schema_migrations` | `version PK`, `name`, `checksum`, `applied_at` | 记录每个已应用的 schema 版本和迁移校验值。 |

辅助索引：`knowledge_cards(course_id, deleted_at)`、`knowledge_cards(deleted_at, next_review_at)`、`knowledge_cards(favorite, deleted_at)`、`questions(card_id, deleted_at)`、`review_records(reviewed_at)`、`review_records(card_id, reviewed_at)`、`review_records(correct, reviewed_at)`、`sources(content_hash)`、`generation_jobs(status, created_at)`、`card_tags(tag_id)`。

## 4. 外键与生命周期策略

每个 SQLite 连接都执行 `PRAGMA foreign_keys = ON`，启动时可读取检查该值。物理删除策略如下：

| 父实体删除 | 子实体约束/动作 | 结果 |
|---|---|---|
| 知识卡 | `questions.card_id ON DELETE RESTRICT`；`review_records.card_id ON DELETE RESTRICT`；`card_tags.card_id ON DELETE CASCADE` 仅清理关联边 | 应用只提供软删除。因复习记录 FK 保护，历史永不随卡片删除级联。仅在无任何历史引用且明确执行数据清理维护时，才允许单独物理删除。 |
| 题目 | `review_records.question_id ON DELETE RESTRICT` | 应用只软删除题目；历史关联保持。若未来需要物理清理，须先按显式保留策略将记录 `question_id` 置空，快照仍保留。 |
| 课程 | `knowledge_cards.course_id ON DELETE SET NULL` | 课程删除事务将关联卡片改成未分类并软删除课程；复习记录在发生时已经保存 `course_name_snapshot`，删除课程时不改写历史记录。 |
| 标签 | `card_tags.tag_id ON DELETE CASCADE` | 删除标签仅移除关系，知识卡不变。 |
| 来源 | `knowledge_cards.source_id ON DELETE SET NULL`；`generation_jobs.source_id ON DELETE RESTRICT` | 来源软删除不影响卡片。只有没有未完成任务时才允许物理清理来源；内容文件按独立保留规则处理。 |
| 生成任务 | `knowledge_cards.generation_id ON DELETE RESTRICT` | 保存后任务作为幂等凭据保留，避免重复确认再次插入卡片。 |

卡片软删除事务：设置卡片 `deleted_at` 和 `deleted_reason`；为其活动题目设置相同删除时间；移除 `card_tags` 关联；保留 `review_records`、原题快照和 generation 记录。恢复时恢复卡片及带有相同删除批次标识的题目；不自动恢复已删除标签关联，避免复活用户明确删除的数据。

## 5. 事务边界

- **生成确认保存**：`BEGIN IMMEDIATE` → 检查 generation 状态及 `saved_at` → 插入/确认来源 → 插入卡片与题目并绑定 generation → 标记任务 `saved` 并写 `saved_at` → `COMMIT`。任一约束失败 `ROLLBACK`，草稿仍可重试。
- **复习提交**：在一个事务内写一条不可变 `review_records`（包含题目与课程快照），更新卡片掌握度和下次复习时间；失败时两者均不改变。
- **删除课程**：同一事务读取课程名用于操作反馈/审计、将关联卡片设为未分类、软删除课程；历史复习行不更新。
- **软删除卡片**：同一事务隐藏卡片和题目并清理标签边；不改动历史记录。
- **备份**：使用 SQLite Online Backup API 或等效一致性快照，避免直接复制正在写入的数据库文件。
- **恢复**：导入临时文件 → `PRAGMA integrity_check` 与 schema 版本校验 → 外键检查 → 原库保留/可回滚 → 原子替换。Key 不在数据库，备份不含 Key。

## 6. 数据库迁移规则

1. 每个迁移使用递增编号，例如 `0001_initial.sql`、`0002_soft_delete_and_history.sql`，只增不改已经发布的迁移。
2. 启动时读取 `schema_migrations`，按顺序在事务中执行未应用迁移，成功后记录版本和 checksum；失败则回滚并停止写入，提供可读错误。
3. 修改表前自动生成数据库备份；迁移只对副本验证后再应用于正式数据库。测试需覆盖空库建库、旧版本升级、重复启动、失败回滚、外键完整性和数据保留。
4. V2 从首版前置设计开始直接建立软删除与快照字段。若此前已创建实际 V1 数据库，升级迁移新增 `deleted_at`、generation 字段及快照；历史记录用当时仍可读取的卡片/题目字段回填快照。已被物理删除的历史无法从数据库迁移恢复，因此上线前必须确认旧版没有级联删除数据。
5. 升级后查询必须统一走仓储层：普通列表过滤软删除；历史统计按 review_records 查询并可连接软删除实体；避免不同页面自行拼过滤规则。

## 7. 需要实际验证的用例

- 删除有历史的卡片后，历史记录数量和旧题目/卡片快照保持不变，默认知识库列表隐藏该卡片。
- 删除课程后，相关活动卡片 `course_id` 为空，历史记录仍显示课程快照。
- 删除标签后，知识卡仍存在且仅失去该标签。
- 同一 generation 重复点保存只生成一份卡片和对应题目；注入中途失败时没有部分数据。
- 迁移重跑不重复应用；迁移失败不留下半套结构；备份恢复后能读回数据。
- 尝试物理删除仍被复习记录引用的卡片/题目时，数据库拒绝操作。

以上均为设计验收用例，当前没有数据库实现，因此未执行。
