import { OPTIONAL_ASSETS } from "./optional-assets";
import type { LunarScienceEventId } from "./types";

export interface LunarScienceEventDef {
  id: LunarScienceEventId;
  title: string;
  body: string;
  achievements?: string[];
  reference: string;
  url: string;
  linkLabel: string;
  image?: string;
}

export const LUNAR_SCIENCE_SEQUENCE: LunarScienceEventId[] = ["lpsc_2011", "epsc_dps_2011", "gld100_2012"];

export const LUNAR_SCIENCE_EVENTS: Record<LunarScienceEventId, LunarScienceEventDef> = {
  lpsc_2011: {
    id: "lpsc_2011",
    title: "LPSC 第42届月球与行星科学会议",
    body: "2011年3月7—11日的第一份会议成果：LPSC 第42届会议，这份摘要是正式期刊论文之前的重要研究报告。研究人员已经开始介绍通过 LROC WAC 立体影像生成全球100米数字地形模型的方法和初步结果。",
    reference: "Scholten, F., Oberst, J., Matz, K.-D., Roatsch, T., Wählisch, M., Robinson, M.S. and the LROC Team (2011) ‘GLD100 – The global lunar 100 meter raster DTM from LROC WAC stereo models’, 42nd Lunar and Planetary Science Conference, The Woodlands, Texas, 7–11 March. LPI Contribution No. 1608, Abstract 2046. Available at: ",
    url: "https://www.lpi.usra.edu/meetings/lpsc2011/pdf/2046.pdf",
    linkLabel: "https://www.lpi.usra.edu/meetings/lpsc2011/pdf/2046.pdf",
  },
  epsc_dps_2011: {
    id: "epsc_dps_2011",
    title: "EPSC–DPS 联合会议",
    body: "2011年10月3—7日，在法国南特这次会议进一步介绍了利用 LROC WAC 跨轨道立体影像进行月球地形重建的工作，DLR 官方文献库将它列为会议报告（Conference Contribution），并明确注明不是同行评审期刊论文。",
    reference: "Scholten, F., Oberst, J. and Robinson, M.S. (2011) ‘GLD100 – Lunar topography from LROC WAC stereo’, EPSC Abstracts, 6, EPSC-DPS2011-1272. European Planetary Science Congress & DPS Joint Meeting, Nantes, France, 3–7 October. Available at: ",
    url: "https://meetingorganizer.copernicus.org/EPSC-DPS2011/EPSC-DPS2011-1272-1.pdf",
    linkLabel: "https://meetingorganizer.copernicus.org/EPSC-DPS2011/EPSC-DPS2011-1272-1.pdf",
  },
  gld100_2012: {
    id: "gld100_2012",
    title: "最终成果：GLD100 研究论文",
    body: "发表机构为美国地球物理联合会（AGU），现由 Wiley 平台提供论文访问。作者利用月球勘测轨道飞行器（LRO）的广角相机 WAC 拍摄的立体影像，通过摄影测量方法重建月球地形。",
    achievements: [
      "生成100米网格间距的月球数字地形模型（GLD100）。",
      "与 LOLA 激光测高数据进行比较，评估高程精度及空间分辨率。",
      "展示陨石坑、断层、月谷和火山穹丘等地貌的地形分析。",
    ],
    reference: "Scholten, F., Oberst, J., Matz, K.-D., Roatsch, T., Wählisch, M., Speyerer, E.J. and Robinson, M.S. (2012) ‘GLD100: The near-global lunar 100 m raster DTM from LROC WAC stereo image data’, Journal of Geophysical Research: Planets, 117, E00H17. ",
    url: "https://doi.org/10.1029/2011JE003926",
    linkLabel: "https://doi.org/10.1029/2011JE003926",
    image: OPTIONAL_ASSETS.lunarTopography ? "/images/gld100-lunar-topography.png" : undefined,
  },
};
