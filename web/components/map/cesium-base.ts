(globalThis as any).CESIUM_BASE_URL = "/cesium";

import { Ion } from "cesium";
const ionToken = process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN;
if (ionToken) {
  Ion.defaultAccessToken = ionToken;
}