export type StreetTreeAttributes = {
  bezirk: string;
  hausnr: string;
  art_bot: string;
  gattung: string;
  strname: string;
  art_dtsch: string;
  baumhoehe: number;
  stammumfg: number;
  kronedurch?: number;
  pflanzjahr: string;
};

export type Feature = {
  feature_id: string;
  type_code: string;
  lon: number;
  lat: number;
  icon: string;
  color: string;
  attributes: Record<string, unknown>;
  last_updated: string;
  _p?: string;
  _r?: string;
};

export type StreetTreeFeature = Feature & {
  type_code: "street_tree";
  attributes: StreetTreeAttributes;
};

export type FeaturesResponse = Feature[];