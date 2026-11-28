import { OPTIONAL_ASSETS } from "./optional-assets";
import type { ChangeMissionEventId } from "./types";

export interface ChangeMissionEventDef {
  id: ChangeMissionEventId;
  title: string;
  body: string;
  reference: string;
  referenceLabel: string;
  url: string;
  image?: string;
  imageAlt: string;
  quarter: string;
  accessed?: string;
}

export const CHANGE_MISSION_SEQUENCE: ChangeMissionEventId[] = ["change1_2007", "change2_2012", "lunar_mapping"];

export const CHANGE_MISSION_EVENTS: Record<ChangeMissionEventId, ChangeMissionEventDef> = {
  change1_2007: {
    id: "change1_2007",
    title: "嫦娥一号的探月任务",
    body: "在2007年10月24日射入太空的嫦娥一号任务是绘制月球全球影像、测量地形、探测元素。分布2007年11月7日进入环月轨道，2008年11月12日公布中国第一幅全月球影像图，2009年3月1日结束任务。",
    referenceLabel: "参考文献 · Harvard",
    reference: "China National Space Administration (CNSA) (2013) ‘质量最高的全月球影像图和月球标准基础地图’ [The highest-quality global lunar image and standard lunar base map]. Available at: ",
    url: "https://www.cnsa.gov.cn/n6758824/n6759009/n6759040/n6759053/n6759179/c6780438/content.html",
    image: OPTIONAL_ASSETS.change1Map ? "/images/change1-global-map.png" : undefined,
    imageAlt: "中国首次月球探测工程全月球影像图",
    quarter: "2013 · Q3",
    accessed: "(Accessed: 20 November 2026).",
  },
  change2_2012: {
    id: "change2_2012",
    title: "嫦娥二号7米分辨率全月球影像图发布 探月工程又取得一项重大科研成果",
    body: "在2010年10月1日发射的嫦娥二号的任务是获取更高分辨率月球影像，调查后续着陆候选区域。2012年2月6日，中国发布嫦娥二号拍摄的7米分辨率全月球影像图，覆盖月球全球表面。",
    referenceLabel: "参考文献 · Harvard",
    reference: "China National Space Administration (CNSA) (2012) ‘嫦娥二号7米分辨率全月球影像图发布 探月工程又取得一项重大科研成果’ [Release of Chang'e-2's 7-metre-resolution global lunar image]. Available at: ",
    url: "https://www.cnsa.gov.cn/n6758823/n6758838/c6771305/content.html",
    image: OPTIONAL_ASSETS.change2Map ? "/images/change2-7m-map.png" : undefined,
    imageAlt: "嫦娥二号全月球摩尔威德投影图",
    quarter: "2013 · Q4",
    accessed: "(Accessed: 20 November 2026).",
  },
  lunar_mapping: {
    id: "lunar_mapping",
    title: "是否更新月球地貌绘制",
    body: "利用嫦娥一号的月球图，嫦娥二号的月球图，LOLA：月球地形高程，LROC WAC：真实表面影像和GLD100：高分辨率地形。更新人类对月球全貌的初步认知。",
    referenceLabel: "图片出处",
    reference: "Figure 5 in 6. GLD100: The Entire Data Set and Full-Resolution Subsets. ",
    url: "https://doi.org/10.1029/2011JE003926",
    image: OPTIONAL_ASSETS.gld100FullDataset ? "/images/gld100-full-dataset.png" : undefined,
    imageAlt: "GLD100 全月数据集与高程分析图",
    quarter: "2013 · Q4",
  },
};
