/**
 * 官方视频 Agent 模板（开放平台 FAQ + solutions.minimaxi.com/debug/video-agent 网格顺序）。
 * 预览 mp4 与保存页 `MiniMaxi 解决方案.html` 中 filecdn.minimax.chat 资源一致。
 */

export type VideoAgentTemplateTab = "all" | "fun" | "portrait" | "t2v" | "commerce";

export interface VideoAgentTemplateDef {
  id: string;
  nameZh: string;
  nameEn: string;
  tab: VideoAgentTemplateTab;
  requiresMedia: boolean;
  requiresText: boolean;
  /** 一句话说明（中文） */
  hint: string;
  /** 官网调试台同款 `<video>` 预览源（无则卡片为占位） */
  previewVideoUrl?: string;
}

export const VIDEO_AGENT_TEMPLATE_TABS: { id: VideoAgentTemplateTab; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "fun", label: "趣味特效" },
  { id: "portrait", label: "写真风格" },
  { id: "t2v", label: "文生视频" },
  { id: "commerce", label: "电商广告" },
];

/** solutions 页面 HTML 中的 filecdn 预览 */
const PV = {
  diving: "https://filecdn.minimax.chat/public/434bb72c-3f55-4094-b06f-fb96bd41ddac.mp4",
  rings: "https://filecdn.minimax.chat/public/4eba7e2b-ae58-4933-965e-3dbde901ed1f.mp4",
  pubg: "https://filecdn.minimax.chat/public/ee7be27a-86e4-45ef-b1fb-829ea078624d.mp4",
  labubu: "https://filecdn.minimax.chat/public/5d6cff91-b030-4c19-a80e-29cfed3ed56d.mp4",
  mcd: "https://filecdn.minimax.chat/public/1f8061fe-f885-4778-810f-5e3a4e148deb.mp4",
  tibetan: "https://filecdn.minimax.chat/public/b7a6e34a-84bd-4f90-81a2-d9495eb19ea1.mp4",
  despair: "https://filecdn.minimax.chat/public/4f21aa52-74bd-488f-b62f-ca03fcb6ed98.mp4",
  loveLetter: "https://filecdn.minimax.chat/public/01f85d47-162b-4d97-856f-8ab3bf8b0101.mp4",
  fourSeasons: "https://filecdn.minimax.chat/public/571229bd-0e33-41be-80bb-716e30ba34f8.mp4",
  femaleTryon: "https://filecdn.minimax.chat/public/215dc60a-8987-4fab-9041-7e2e064b3eb7.mp4",
  maleTryon: "https://filecdn.minimax.chat/public/db76ea00-9919-43e9-9457-a0548430984c.mp4",
} as const;

export function tabLabel(tab: VideoAgentTemplateTab): string {
  return VIDEO_AGENT_TEMPLATE_TABS.find((x) => x.id === tab)?.label ?? tab;
}

/**
 * 前 11 项顺序与 solutions 调试台「全部」网格一致，其后为 FAQ 其余模板。
 * 跳水 ID：国际站文档为 392747428568649728；国内文档为 392753057216684038，请按账号区域择一。
 */
export const VIDEO_AGENT_TEMPLATES: VideoAgentTemplateDef[] = [
  {
    id: "392747428568649728",
    nameZh: "跳水",
    nameEn: "Diving",
    tab: "fun",
    requiresMedia: true,
    requiresText: false,
    hint: "上传人物照片，生成照片中主体完成跳水动作的视频",
    previewVideoUrl: PV.diving,
  },
  {
    id: "393881433990066176",
    nameZh: "吊环",
    nameEn: "Still rings",
    tab: "fun",
    requiresMedia: true,
    requiresText: false,
    hint: "上传宠物照片，生成图中主体完成完美吊环动作的视频",
    previewVideoUrl: PV.rings,
  },
  {
    id: "393769180141805569",
    nameZh: "绝地求生",
    nameEn: "Run for Life",
    tab: "fun",
    requiresMedia: true,
    requiresText: true,
    hint: "上传宠物图片并输入野兽种类，生成宠物野外绝地求生视频",
    previewVideoUrl: PV.pubg,
  },
  {
    id: "394246956137422856",
    nameZh: "万物皆可 Labubu",
    nameEn: "Everything Labubu",
    tab: "fun",
    requiresMedia: true,
    requiresText: false,
    hint: "上传人物或宠物照片，生成 Labubu 换脸视频",
    previewVideoUrl: PV.labubu,
  },
  {
    id: "393879757702918151",
    nameZh: "麦当劳宠物外卖员",
    nameEn: "McDonald's Delivery Pet",
    tab: "fun",
    requiresMedia: true,
    requiresText: false,
    hint: "上传爱宠照片，生成麦当劳宠物外卖员视频",
    previewVideoUrl: PV.mcd,
  },
  {
    id: "393766210733957121",
    nameZh: "藏族风写真",
    nameEn: "Tibetan Style Portrait",
    tab: "portrait",
    requiresMedia: true,
    requiresText: false,
    hint: "上传面部参考图，生成藏族风视频写真",
    previewVideoUrl: PV.tibetan,
  },
  {
    id: "394125185182695432",
    nameZh: "生无可恋",
    nameEn: "Existential Dread",
    tab: "fun",
    requiresMedia: false,
    requiresText: true,
    hint: "输入主角与痛苦情境描述，一键生成角色「生无可恋」小动画",
    previewVideoUrl: PV.despair,
  },
  {
    id: "393857704283172864",
    nameZh: "情书写真",
    nameEn: "Love Letter Portrait",
    tab: "portrait",
    requiresMedia: true,
    requiresText: false,
    hint: "上传照片，生成冬日雪景写真视频",
    previewVideoUrl: PV.loveLetter,
  },
  {
    id: "398574688191234048",
    nameZh: "四季写真",
    nameEn: "Four Seasons Portrait",
    tab: "portrait",
    requiresMedia: true,
    requiresText: false,
    hint: "上传人脸照片，生成四季写真视频",
    previewVideoUrl: PV.fourSeasons,
  },
  {
    id: "393866076583718914",
    nameZh: "女模特试穿广告",
    nameEn: "Female Model Try-On",
    tab: "portrait",
    requiresMedia: true,
    requiresText: false,
    hint: "上传服装图片，生成女模特试穿对应服装的广告",
    previewVideoUrl: PV.femaleTryon,
  },
  {
    id: "393876118804459526",
    nameZh: "男模特试穿广告",
    nameEn: "Male Model Try-On",
    tab: "portrait",
    requiresMedia: true,
    requiresText: false,
    hint: "上传服装图片，生成男模特试穿对应服装的广告",
    previewVideoUrl: PV.maleTryon,
  },
  {
    id: "397087679467597833",
    nameZh: "汽车机甲",
    nameEn: "Transformers",
    tab: "fun",
    requiresMedia: true,
    requiresText: false,
    hint: "上传汽车图，生成变形机甲视频",
  },
  {
    id: "393498001241890824",
    nameZh: "举重",
    nameEn: "Weightlifting",
    tab: "fun",
    requiresMedia: true,
    requiresText: false,
    hint: "上传宠物图，生成举重动作",
  },
  {
    id: "393488336655310850",
    nameZh: "攀岩",
    nameEn: "Climbing",
    tab: "fun",
    requiresMedia: true,
    requiresText: false,
    hint: "上传图片，生成攀岩完成动作",
  },
  {
    id: "394514820878671878",
    nameZh: "动漫日常",
    nameEn: "Anime Life Sim",
    tab: "t2v",
    requiresMedia: false,
    requiresText: true,
    hint: "纯文本描述场景，生成动漫风格日常画面",
  },
  {
    id: "397017167949312007",
    nameZh: "宠物飞行员",
    nameEn: "Pet Pilot",
    tab: "fun",
    requiresMedia: true,
    requiresText: false,
    hint: "上传宠物图，生成驾驶战机镜头",
  },
  {
    id: "394176968202485769",
    nameZh: "微缩手办广告",
    nameEn: "Miniature Set Ad",
    tab: "commerce",
    requiresMedia: true,
    requiresText: false,
    hint: "产品图 → 微缩手办制作过程",
  },
  {
    id: "394875727173492739",
    nameZh: "艺术字体",
    nameEn: "Art Fonts",
    tab: "t2v",
    requiresMedia: false,
    requiresText: true,
    hint: "英文词 + 元素描述，生成装饰字体",
  },
  {
    id: "394220989629177861",
    nameZh: "流体饮料",
    nameEn: "Drinkfall",
    tab: "commerce",
    requiresMedia: true,
    requiresText: false,
    hint: "饮料产品图 → 流体瀑布展示",
  },
  {
    id: "393853165953970178",
    nameZh: "电商极简展示",
    nameEn: "E-commerce Display",
    tab: "commerce",
    requiresMedia: false,
    requiresText: true,
    hint: "文本描述商品，生成极简电商展示视频",
  },
  {
    id: "401431836934868999",
    nameZh: "3D 角色讲解",
    nameEn: "3D character product",
    tab: "commerce",
    requiresMedia: true,
    requiresText: true,
    hint: "产品图 + 文案要求，3D 角色讲解",
  },
];

export function filterTemplatesByTab(tab: VideoAgentTemplateTab): VideoAgentTemplateDef[] {
  if (tab === "all") return VIDEO_AGENT_TEMPLATES;
  return VIDEO_AGENT_TEMPLATES.filter((t) => t.tab === tab);
}
