import { registerMap } from "echarts";
import { KOREA_MAP } from "../charts/mapChart";

let loading: Promise<void> | null = null;
let ready = false;

/** 시도 지도가 등록되었는지 (등록 전에 map 시리즈를 그리면 ECharts 오류) */
export const isKoreaMapReady = () => ready;

/**
 * 시도 지도(약 70KB)를 처음 필요할 때만 불러와 ECharts 에 등록합니다 (클라이언트 전용, 한 번만).
 * 지도 JSON 은 별도 파일로 분리되어 지도 차트를 쓰지 않으면 받지 않습니다.
 * echarts 는 echarts-for-react 가 이미 불러오므로 같은 인스턴스에 등록됩니다.
 */
export function ensureKoreaMap(): Promise<void> {
  loading ??= import("./korea-sido-2026.json").then((geo) => {
    registerMap(KOREA_MAP, (geo as { default: unknown }).default as Parameters<typeof registerMap>[1]);
    ready = true;
  });
  return loading;
}
