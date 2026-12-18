// Source-backed capabilities are separate from our integration hypotheses.
export const bases={
 pi:{name:"Pi Agent Core",native:"在应用内调用 Agent 循环，管理状态和工具调用。",fit:"已有 Node.js 服务，希望只暴露少量业务工具，由服务端决定每个会话能做什么。",cost:"复用现有服务和模型接入。仍需接入身份、持久化、隔离和审计。",probe:"模拟同一订单号被两个租户查询，检查工具入参、上下文隔离和重连后的状态。",url:"https://github.com/earendil-works/pi"},
 codex:{name:"OpenAI Codex",native:"app-server 提供会话、回合、事件流及审批协议，支持沙箱策略。",fit:"任务需要操作仓库、运行测试或在审批后继续执行，且已有前端负责展示进度。",cost:"需要管理工作区和进程，把审批请求接入产品。纯查单服务可能用不到这些能力。",probe:"用隔离仓库回放一次修复，拒绝一次写入再恢复会话，检查文件变更和审批记录。",url:"https://developers.openai.com/blog/codex-as-a-platform"},
 dsh:{name:"DeepSeek Harness · dsh",native:"基于 Cordis 的插件架构，官方标注为开发者预览。",fit:"多条业务线复用插件，需要按场景替换组件并单独维护版本。",cost:"验证插件依赖、生命周期和升级兼容性。调用 DeepSeek 模型本身不要求使用 dsh。",probe:"让两套配置共用一个检索插件，升级后回放旧调用，测回滚和故障影响范围。",url:"https://github.com/deepseek-ai/deepseek-harness"},
 kimi:{name:"Kimi Code CLI",native:"通过 ACP 接入编辑器，支持 MCP、Skills 和生命周期钩子。",fit:"用户在 IDE 或终端工作，已部署 MCP 工具，期望保留交互和审批体验。",cost:"接入后端需验证 CLI 常驻、凭据隔离和并发会话管理。",probe:"从目标编辑器发起受限的 MCP 查询，断开后重连，核对授权与会话归属。",url:"https://github.com/MoonshotAI/kimi-code"},
 claude:{name:"Claude Agent SDK",native:"官方 Python 与 TypeScript SDK 可调用 Claude Code 运行时，包含工具、会话、权限和钩子。",fit:"希望复用现成的文件操作、工具权限与事件拦截，并能部署相应运行时。",cost:"先核实二进制依赖、模型端点和授权。已有的第三方推理接口需单独验证适配。",probe:"仅开放只读工具，要求尝试写入并验证拒绝记录，再测试会话恢复。",url:"https://code.claude.com/docs/en/agent-sdk/overview"},
 none:{name:"确定性程序",native:"用普通服务、规则或状态机执行固定逻辑。",fit:"输入字段和执行顺序固定，错误可直接判定。",cost:"自行维护异常路径。自然语言歧义多时需单独处理。",probe:"用相同测试集比较规则覆盖率、错判代价和转人工量。"}
};
