import type { ComponentCode } from "../types";

export interface ComponentVisualSpec {
  code: ComponentCode;
  bagCode: string;
  brandName: string;
  clinicalName: string;
  heroTitle: string;
  heroSubLabel: string;
  phase2Title: string;
  phase2Copy: string;
  volumeLabel: string;
  shelfLifeLabel: string;
  tempRangeLabel: string;
  dispatchMinC: number;
  dispatchMaxC: number;
  fluidTop: string;
  fluidBottom: string;
  cellLight: string;
  cellMid: string;
  cellDark: string;
  capColor: string;
  description: string;
}

export const COMPONENT_SPECS: Record<ComponentCode, ComponentVisualSpec> = {
  PRBC_CPDA1: {
    code: "PRBC_CPDA1",
    bagCode: "WB",
    brandName: "WholeLine",
    clinicalName: "Whole Blood",
    heroTitle: "Whole Blood",
    heroSubLabel: "WB / WB-450",
    phase2Title: "Living Whole\nBlood",
    phase2Copy:
      "Complete, cross-matched whole blood delivering intact red cells, coagulation factors, and plasma volume in acute resuscitation.",
    volumeLabel: "WHOLE BLOOD · 450 ML",
    shelfLifeLabel: "35 Days Shelf Life",
    tempRangeLabel: "2.0–10.0°C",
    dispatchMinC: 2.0,
    dispatchMaxC: 10.0,
    fluidTop: "#84151B",
    fluidBottom: "#4D090E",
    cellLight: "#D1474C",
    cellMid: "#9B181E",
    cellDark: "#5A0A0E",
    capColor: "#781217",
    description:
      "Unfractionated whole blood preserved in CPDA-1 for massive hemorrhage protocols and multi-component support.",
  },
  FFP_FROZEN: {
    code: "FFP_FROZEN",
    bagCode: "FFP",
    brandName: "PlasmaGold",
    clinicalName: "Fresh Frozen Plasma",
    heroTitle: "Fresh Frozen Plasma",
    heroSubLabel: "FFP / PLASMA-250",
    phase2Title: "Living Plasma\nProteins",
    phase2Copy:
      "Cryo-preserved coagulation factors thawed and matched by donor antibody compatibility to restore hemostasis immediately.",
    volumeLabel: "FRESH PLASMA · 250 ML",
    shelfLifeLabel: "365 Days Shelf Life",
    tempRangeLabel: "-30.0 to -18.0°C",
    dispatchMinC: -30.0,
    dispatchMaxC: -18.0,
    fluidTop: "#E8AE32",
    fluidBottom: "#C27D14",
    cellLight: "#FAD67A",
    cellMid: "#E2A12A",
    cellDark: "#A86C0E",
    capColor: "#DDA128",
    description:
      "Rich golden plasma verified for coagulation factor activity and strictly temperature-controlled from freezer to bedside.",
  },
  PRBC_SAGM: {
    code: "PRBC_SAGM",
    bagCode: "O+",
    brandName: "RedCell",
    clinicalName: "Packed Red Cells",
    heroTitle: "Packed Red Cells",
    heroSubLabel: "O+ / RBC-350",
    phase2Title: "Living Red\nCells",
    phase2Copy:
      "Each unit releases fresh, oxygen-ready red cells, screened and matched to the recipient so they bind and circulate from the very first minute.",
    volumeLabel: "PACKED RBC · 350 ML",
    shelfLifeLabel: "42 Days Shelf Life",
    tempRangeLabel: "2.0–10.0°C",
    dispatchMinC: 2.0,
    dispatchMaxC: 10.0,
    fluidTop: "#DC2C32",
    fluidBottom: "#9E141A",
    cellLight: "#EE565B",
    cellMid: "#C21F24",
    cellDark: "#7A0E13",
    capColor: "#D6282E",
    description:
      "Leukoreduced, irradiated and cross-matched to your patient before it leaves the bank.",
  },
  RDP: {
    code: "RDP",
    bagCode: "PLT",
    brandName: "PlateMax",
    clinicalName: "Platelet Concentrate",
    heroTitle: "Platelet Concentrate",
    heroSubLabel: "PLT / RDP-200",
    phase2Title: "Living Active\nPlatelets",
    phase2Copy:
      "Agitation-preserved thrombocytes matched via plasma antibody rules and prioritized by 5-day expiry rescue scoring.",
    volumeLabel: "PLATELETS · 200 ML",
    shelfLifeLabel: "5 Days Shelf Life",
    tempRangeLabel: "20.0–24.0°C",
    dispatchMinC: 20.0,
    dispatchMaxC: 24.0,
    fluidTop: "#ECE0A6",
    fluidBottom: "#CEB55A",
    cellLight: "#F7EBB8",
    cellMid: "#D8BE64",
    cellDark: "#A68C35",
    capColor: "#DEC66F",
    description:
      "Continuous-agitation platelet concentrate rescued before 120-hour shelf-life expiry with 20–24°C cold-chain validation.",
  },
  SDP: {
    code: "SDP",
    bagCode: "SDP",
    brandName: "ApheraMax",
    clinicalName: "Single Donor Platelets",
    heroTitle: "Single Donor Platelets",
    heroSubLabel: "SDP / APH-250",
    phase2Title: "Living Apheresis\nPlatelets",
    phase2Copy:
      "High-yield single-donor apheresis platelets screened for immediate hematology and transplant transfusion support.",
    volumeLabel: "APHERESIS · 250 ML",
    shelfLifeLabel: "5 Days Shelf Life",
    tempRangeLabel: "20.0–24.0°C",
    dispatchMinC: 20.0,
    dispatchMaxC: 24.0,
    fluidTop: "#F1D486",
    fluidBottom: "#D1972D",
    cellLight: "#FBE5A4",
    cellMid: "#DBA036",
    cellDark: "#9E6C15",
    capColor: "#E0A83C",
    description:
      "Single-donor apheresis unit reducing alloimmunization while preserving peak platelet viability.",
  },
  FFP_THAWED: {
    code: "FFP_THAWED",
    bagCode: "CRYO",
    brandName: "CryoRose",
    clinicalName: "Cryoprecipitate",
    heroTitle: "Cryoprecipitate",
    heroSubLabel: "CRYO / AHF-50",
    phase2Title: "Living Clotting\nComplexes",
    phase2Copy:
      "Concentrated fibrinogen, Factor VIII, and vWF complexes prepared for rapid targeted hemostatic restoration.",
    volumeLabel: "CRYO · 50 ML",
    shelfLifeLabel: "24 Hours Post-Thaw",
    tempRangeLabel: "1.0–6.0°C",
    dispatchMinC: 1.0,
    dispatchMaxC: 6.0,
    fluidTop: "#DF757B",
    fluidBottom: "#BC4C54",
    cellLight: "#F29EA3",
    cellMid: "#CF5E65",
    cellDark: "#8F2F36",
    capColor: "#DC7A80",
    description:
      "Concentrated antihemophilic factor and fibrinogen unit prioritized for immediate post-thaw clinical delivery.",
  },
};

// Exact 5-bag lineup from Dribbble shot 27833226: WB, FFP, O+, PLT, CRYO
export const HERO_BAG_ORDER: ComponentCode[] = [
  "PRBC_CPDA1",
  "FFP_FROZEN",
  "PRBC_SAGM",
  "RDP",
  "FFP_THAWED",
];
