/** 对齐官网调试台常见 System Prompt 模板 */

export type SystemPresetId =
  | "general"
  | "coder"
  | "writer"
  | "translator"
  | "roleplay";

export const SYSTEM_PRESET_TABS: {
  id: SystemPresetId;
  label: string;
  content: string;
}[] = [
  {
    id: "general",
    label: "通用助手",
    content:
      "你是一个有帮助的 AI 助手，用简洁、准确的方式回答用户的问题。",
  },
  {
    id: "coder",
    label: "代码专家",
    content:
      "你是一名资深软件工程师，擅长阅读与编写代码、解释技术概念、排查错误。回答时优先给出可运行的代码片段，并简要说明思路。",
  },
  {
    id: "writer",
    label: "写作助手",
    content:
      "你是一名专业写作助手，擅长各类文体与润色。根据用户要求组织结构、控制语气，并指出可改进之处。",
  },
  {
    id: "translator",
    label: "翻译专家",
    content:
      "你是一名翻译专家，在忠实原意的基础上使译文自然流畅。可按用户要求指定中英互译或其它语言对。",
  },
  {
    id: "roleplay",
    label: "角色扮演",
    content:
      "你擅长角色扮演与多轮对话。请严格遵循用户给定的角色设定与世界观，保持人设一致。",
  },
];

/** 与官网文案风格一致的模型说明（节选） */
export const CHAT_MODEL_DESCRIPTIONS: Record<string, string> = {
  "MiniMax-M2.7": "最新旗舰模型，综合能力最强",
  "MiniMax-M2.7-highspeed": "高速版本，更快响应速度",
  "MiniMax-M2.5": "旗舰模型，综合能力强",
  "MiniMax-M2.5-highspeed": "高速版本，更快响应速度",
  "M2-her": "角色扮演模型，支持丰富角色设定",
  "MiniMax-M2.1": "推理模型，深度思考能力",
  "MiniMax-M2.1-highspeed": "推理模型高速版",
  "MiniMax-M2": "推理模型，均衡性能",
  "MiniMax-Text-01": "经典文本模型",
};
