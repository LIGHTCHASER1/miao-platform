# Miao’s Platform · 垂类任务工作台

首次克隆时，在本机 SSH 配置中设置 `studio-ecs` 和 `studio-gpu` 两个别名，或在项目根目录的 `ssh-targets.local.json` 中设置 `{"ecs":"studio-ecs","gpu":"studio-gpu"}`，将值改为自己的 SSH 目标。后者仅供连接脚本使用，手动 SSH 时请换成对应的目标。仓库不包含服务器上的运行配置、会话库、密钥或模型权重。

双击本目录的「打开 Pi Studio.cmd」，或访问 [Pi Studio](http://127.0.0.1:18081/)。对话只需电脑通过 SSH 登录 ECS，并由 ECS 访问 DeepSeek。电脑休眠或断网后，双击入口恢复 ECS 隧道。

## 试用

1. 选电商售后、工单意图或数学推理样例，检查自动填入的问题和数据，点发送。也可以输入新任务，上传 UTF-8 的 CSV、JSON、JSONL 或逐行文本文件，每次一个，最多 5 MB、5 万行、100 列。
2. 可手选 Harness、SFT、RL，默认按问题关键词与字段识别路线。检查字段、样本量和首条记录。用追问修改约束或尝试其他路线。复制或导出 Markdown 前请复核模型建议，尤其是小样本推断与数字。
3. 侧栏可复用已保存的数据集和打开会话。成功结束的请求才持久化。原始文件内容和会话存放于 ECS 的 data/studio.sqlite，浏览器 Cookie 用于识别访问者，换浏览器或清除 Cookie 会失去原会话入口。请使用脱敏数据。当前没有多人身份管理，请保持私有访问。

## 运行位置

- Windows 的 pi-studio 目录保存源代码、SSH 连接脚本和部署文件。浏览器通过本机 18081 访问 ECS，监听限于回环地址。
- ECS 的 /opt/pi-studio 运行 pi-studio.service。Node 24 加载 Pi Agent Core 和 skills 下的五个 SKILL.md，解析表格、统计缺失与重复、路由技能、流式返回建议并保存会话。对话调用 DeepSeek 官方 API，默认 deepseek-flash，按量计费。模型接收当前问题、至多六轮近期同模型对话、相关公开资料、附件的字段名及汇总统计。附件原始行和旧 Qwen 对话只保存在 ECS。请勿在问题、字段名或可分享的内容中放入敏感信息。
- A100 的 /home/user/proj/pi-studio 运行用户级 pi-studio-model.service。GPU 1 上的 vLLM 在 18768 提供 Qwen2.5-VL-3B-Instruct 文本推理，复用已缓存权重和已有 verl 环境。两台服务器的 runtime 目录包含本机专用配置，请勿提交或覆盖。
- 当前只提供方案生成和模型推理。训练、评测任务与生产发布均需单独执行。

## 开发与排查

ECS 的 systemd 服务从 /etc/pi-studio/deepseek.env 读取 DEEPSEEK_API_KEY 和 DEEPSEEK_MODEL。该文件保留在 ECS，属主为 root，权限 0600。更换密钥后重启 pi-studio。服务不会自动回退到 Qwen。

本机修改 skills 下对应的 SKILL.md，保留 name 与 description。若增加新路线，还需修改 planner.mjs 的 chooseRoute 和 instructions、server.mjs 的入参校验以及 web/app.js 的菜单。将修改的源码与技能同步至 ECS 后，确认服务账户能读取并重启 pi-studio。A100 上的工作副本供实验使用，不会自动同步。

以下命令从本目录运行。手动启动 ECS 隧道前，先检查端口是否已被使用。

```powershell
.\connect.ps1 -Link ecs
```

```powershell
.\open-studio.ps1 -NoBrowser
ssh studio-gpu 'systemctl --user status pi-studio-model --no-pager'
ssh studio-ecs 'systemctl status pi-studio --no-pager'
```

## 方法论调研

打开 [证据链](http://127.0.0.1:18081/evidence)，从下拉列表切换对话方案与公开示例。旧入口重定向到同一页面。首轮业务输入触发调研和 evidence-map 复核，DeepSeek 通过 Pi 调用 draw_evidence。节点只保留工具返回的文献编号，仍需人工核查关联强度。方案有独立地址 /evidence?solution=… ，以大步骤组织依据。点击“追问这一步”会锁定该阶段，其余阶段不变。阶段详情保留至多 12 次历史建议。方案链接按浏览器会话隔离。任务表单默认待办，保存后内容共享，训练另行安排。

当前版本采用人工维护的来源库。证据节点使用固定版本的 arXiv 摘要、第一作者、首次提交年份、英文定位短语和中文转述。场景到文献的边表示项目迁移假设。对话中开启「查论文」时，Pi 可调用 OpenAlex 关键词检索，使用题名和摘要片段。检索服务仅接收预设方法词，不接收业务内容。关闭后只用站内库。模型补充建议仍需人工复核。

检索代码在 research.mjs，使用中文双字词和英文词的 BM25 排序。场景由人工选择或按任务路线和关键词识别。场景内优先显示指定文献，其余按相关性排序。未识别场景时只提供相关方法或提示缺少证据。规划请求不向外部论文站点发送业务数据。

维护入口为 research/catalog.json。增加论文时填写唯一编号、固定版本、摘要中的短定位语、发现与局限，并在场景中关联。每个场景包含三条分支，分别填写方法、迁移实验和指标。新增场景时同步补充 web/research.js 中的图标。修改后执行 node --test research.test.mjs，核对摘要原文，部署至 ECS 并重启 pi-studio。测试检查结构和引用链，不能替代对论文的人工核对。

## 从论文到实验

证据链优先展示项目提案。research/designs.json 记录六个待验证的业务假设，包含缺口、机制、对照和放弃条件。Pi 结合 synthesis 技能和检索证据，由 DeepSeek 生成实验设计和答复。已完成的历史实验保留实际使用的模型记录。请核对模型反例与建议后再执行。这里没有做全球新颖性检索，也没有自动训练。

数学推理的先导实验使用 Qwen2.5-VL-3B-Instruct，固定一个乘减模板的 12 组数字，每组包含原题、改写和数值变体。直接作答与列式各 36 次独立推理，重算复用列式结果。列式提示给出格式示例，因此不宜把差值完全归因为模型推理能力。可在 A100 项目根目录加载本项目 runtime/model.env 后运行 python3 experiments/paired_math.py 或增加 --formula，结果输出到标准输出。两份存档为 research/math-pilot.json 和 research/math-formula.json。

## 实验任务

[打开实验任务看板](http://127.0.0.1:18081/tasks)。调研提案和对话方案都可以预填新建表单，保存前请删掉不宜共享的信息。保存后可见范围为所有可访问此私有工作台的使用者。个人对话和附件仍按各自浏览器隔离。不要将端口直接暴露给公网。

可录入负责人、截止日期、资源、实验设计、验收标准和阻塞或结果说明。优先级 P0 最高，待安排任务按优先级展示，入队时追加到队尾，箭头调整执行顺序。所有未归档任务按行显示，点击任务行编辑状态。顶部状态筛选可查看各状态数量和归档任务。进行中需要指定负责人，阻塞或完成需附说明。归档任务可恢复。看板使用 ECS 上同一个 SQLite 文件里的 task_board 表，保存时检查版本，每 15 秒拉取变更。前端只记录人工安排，不会自动登录节点、占卡、执行训练、邀请成员或发送通知。

运行 node --test research.test.mjs tasks.test.mjs 检查证据引用、队列调序、状态流转、版本冲突和试验统计。
 
## 公开实验

在 /evidence 的示例选择器进入五组公开数据的十个实验问题。图中分母为指定评测切片，回放仅包含 8 条关注记录和 4 条对照，按原文件的 1 起始数据行定位。选择具体记录后再进入对话或任务，链接带有该行号。任务草稿保存后项目成员可见，进入队列不会启动训练。

### 在 A100 复算
从独立的 pi-studio 项目根目录执行，使用 Python 3.12、NumPy 2.2.6、scikit-learn 1.8.0。数据由 experiments/fetch_public.py 从上游获取，原文件哈希有差异时脚本会停下。数据集来源、作者、许可和抽样限制见 labs/catalog.json。

```bash
python experiments/fetch_public.py
cp labs/gsm_run.json runtime/public/gsm_run.json
python experiments/open_cases.py
```

以上命令会用归档预测复算 labs/bench.json。要重新做模型推理，可在隔离的副本里把第二步换成 python experiments/gsm_probe.py，需同机 vLLM 端口 18768 和环境变量 VLLM_API_KEY。不要用新推理结果覆盖历史报告。模型服务和 GPU 版本的差异可能改变输出。若从网页下载逐题文件，可用以下方式还原原始 JSON，保留下载文件中的 MIT 许可。

```python
from pathlib import Path
import json
run=json.loads(Path("gsm-results.json").read_text(encoding="utf8"))["run"]
Path("runtime/public/gsm_run.json").write_bytes(json.dumps(run,ensure_ascii=False).encode())
```

原始测试题、展示的失败样本和变体分析都用于诊断。改动方案须用独立留出集复核，禁止在这些样本上选择参数后报告泛化提升。运行 node --test cases.test.mjs research.test.mjs tasks.test.mjs cloud.test.mjs 校验数据约束和平台逻辑。

### 混合方法图

在 /evidence?demo=hybrid 查看基于假设数据的多语言售后方案。新方案支持以模块和子步骤组织的技术组合。实线子步骤列入本期，虚线子步骤需核对启动条件。点击子步骤查看输入、行动、文献、预期和验收，通过“追问这个子步骤”仅更新当前节点。旧版方案可用“用 Agent 细化旧模块”预填提问，发送后才会调用模型。发布信息到共享看板前应复核任务摘要。

### 输入输出演示
在方法图中点子步骤，按“输入与输出”“处理过程”“文献与验收”浏览。DeepSeek 在完成方案后按模块调用 attach_examples，最多同时生成三个模块。每份合成记录须含字段解释、3 至 5 项操作及中间值、输出、异常处理和下游用途。合成演示不等于模型跑分。按子步骤追问时仅重做选中记录。生成演示会产生额外 API 用量。

### 交付架构和执行流程
Pi 在方案确认后将活动步骤交给独立的 delivery-architecture Skill，调用 design_delivery 绘制在线组件和实际启用的训练产线。架构和执行流程上下排列。组件回链业务步骤，可查看接口、失败条件和节点讨论。合并训练时按候选独立评测或前序权重依赖绘制。旧方案缺少架构数据时自动归纳草图并标明来源。

### 底座选择和工作流

Pi Studio 是规划器。select_runtime 依据目标应用的交付形态与复用边界比较 Pi、Codex、dsh、Kimi Code 和 Claude Agent SDK，也可建议直接使用确定性程序。能力资料来自每个候选的官方链接，未跑成本基准测试。draw_evidence 的模块与动作按职责拆分。wire_workflow 按触发时机连线，验证动作覆盖、可达性、判断出口及有限重试。校验失败时给出提示并保留方案内容。路径推演仅模拟选择，不调用任何现场业务工具。底座选择仅用于内部预分析。证据链聚焦业务步骤，支持在节点内讨论并带回主对话修改。图形布局使用本地打包的 @dagrejs/dagre 1.1.5，许可见 web/vendor/dagre.LICENSE。
