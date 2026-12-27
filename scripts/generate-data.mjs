import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = path.resolve(__dirname, "../data/ep_patents_sample.json");

// Deterministic PRNG (Mulberry32) so dataset is reproducible
function createRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createRng(20250226);

function pickWeighted(items) {
  const total = items.reduce((acc, item) => acc + item.weight, 0);
  let r = rng() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return items[items.length - 1];
}

function pickOne(arr) {
  return arr[Math.floor(rng() * arr.length)];
}

const DOMAINS = [
  {
    cpc_section: "G06",
    tech_domain: "AI & Computing",
    weight: 26,
    baseGrantProb: 0.56,
    euroPctProb: 0.62,
    typeWeights: [
      { value: "Corporate", weight: 52 },
      { value: "Startup/SME", weight: 29 },
      { value: "University/PRO", weight: 19 },
    ],
    countryWeights: [
      { value: "US", weight: 24 },
      { value: "DE", weight: 16 },
      { value: "CN", weight: 16 },
      { value: "FR", weight: 12 },
      { value: "GB", weight: 9 },
      { value: "JP", weight: 7 },
      { value: "NL", weight: 5 },
      { value: "CH", weight: 5 },
      { value: "KR", weight: 4 },
      { value: "SE", weight: 2 },
    ],
    titleTemplates: [
      "Low-latency neural network quantization for edge inference processors",
      "Federated learning architecture with differential privacy guarantees",
      "Transformer attention pruning for resource-constrained industrial devices",
      "Explainable anomaly detection in real-time telemetry streams",
      "Hardware-accelerated sparse matrix multiplication for deep learning",
      "Multimodal sensor fusion using self-supervised representation learning",
      "Zero-shot defect classification in automated optical inspection systems",
      "Adaptive model distillation pipeline for autonomous robotics control",
    ],
  },
  {
    cpc_section: "Y02",
    tech_domain: "Clean Energy",
    weight: 24,
    baseGrantProb: 0.68,
    euroPctProb: 0.54,
    typeWeights: [
      { value: "Corporate", weight: 58 },
      { value: "Startup/SME", weight: 24 },
      { value: "University/PRO", weight: 18 },
    ],
    countryWeights: [
      { value: "DE", weight: 23 },
      { value: "US", weight: 15 },
      { value: "FR", weight: 13 },
      { value: "CN", weight: 12 },
      { value: "JP", weight: 10 },
      { value: "NL", weight: 8 },
      { value: "SE", weight: 7 },
      { value: "CH", weight: 5 },
      { value: "GB", weight: 4 },
      { value: "KR", weight: 3 },
    ],
    titleTemplates: [
      "Solid-state lithium-metal battery electrolyte with dendritic suppression",
      "Proton exchange membrane electrolyzer stack for green hydrogen production",
      "Perovskite-silicon tandem photovoltaic cell with moisture barrier layer",
      "Grid-forming inverter control for high-penetration renewable microgrids",
      "Direct air capture sorbent regeneration using low-grade waste heat",
      "Blade pitch optimization for offshore floating wind turbine arrays",
      "Thermal energy storage unit employing phase-change composite alloys",
      "Closed-loop hydrometallurgical cathode recovery from spent EV batteries",
    ],
  },
  {
    cpc_section: "A61",
    tech_domain: "Biotech & MedTech",
    weight: 20,
    baseGrantProb: 0.52,
    euroPctProb: 0.68,
    typeWeights: [
      { value: "Corporate", weight: 50 },
      { value: "Startup/SME", weight: 26 },
      { value: "University/PRO", weight: 24 },
    ],
    countryWeights: [
      { value: "US", weight: 22 },
      { value: "CH", weight: 16 },
      { value: "DE", weight: 15 },
      { value: "FR", weight: 13 },
      { value: "GB", weight: 10 },
      { value: "NL", weight: 7 },
      { value: "JP", weight: 6 },
      { value: "CN", weight: 5 },
      { value: "SE", weight: 4 },
      { value: "KR", weight: 2 },
    ],
    titleTemplates: [
      "Lipid nanoparticle formulation for targeted mRNA delivery to hepatic cells",
      "Microfluidic point-of-care biosensor for multiplexed biomarker assay",
      "CRISPR-Cas base editing complex with reduced off-target cleavage",
      "Implantable closed-loop neuromodulation device with wireless telemetry",
      "Bispecific monoclonal antibody targeting tumor microenvironment checkpoints",
      "Optical coherence tomography catheter for intravascular plaque imaging",
      "Hydrogel scaffold for three-dimensional bio-printed tissue regeneration",
      "AI-assisted surgical navigation system for minimally invasive endoscopy",
    ],
  },
  {
    cpc_section: "H01",
    tech_domain: "Semiconductors",
    weight: 16,
    baseGrantProb: 0.72,
    euroPctProb: 0.58,
    typeWeights: [
      { value: "Corporate", weight: 72 },
      { value: "Startup/SME", weight: 16 },
      { value: "University/PRO", weight: 12 },
    ],
    countryWeights: [
      { value: "US", weight: 20 },
      { value: "NL", weight: 16 },
      { value: "DE", weight: 15 },
      { value: "JP", weight: 14 },
      { value: "KR", weight: 12 },
      { value: "CN", weight: 10 },
      { value: "FR", weight: 6 },
      { value: "CH", weight: 3 },
      { value: "GB", weight: 2 },
      { value: "SE", weight: 2 },
    ],
    titleTemplates: [
      "Extreme ultraviolet lithography pellicle membrane with high thermal stability",
      "Gate-all-around nanosheet field-effect transistor with backside power rail",
      "Silicon carbide trench MOSFET with reduced gate oxide electric field",
      "Hybrid copper-to-copper wafer bonding for 3D stacked chiplet packages",
      "Photonic integrated circuit waveguide modulator on silicon nitride",
      "Atomic layer deposition precursor for high-k dielectric gate stacks",
      "Gallium nitride high-electron-mobility transistor for RF power amplifiers",
      "Cryogenic CMOS control circuit for scalable superconducting qubit arrays",
    ],
  },
  {
    cpc_section: "H04",
    tech_domain: "Telecom & 5G",
    weight: 14,
    baseGrantProb: 0.64,
    euroPctProb: 0.74,
    typeWeights: [
      { value: "Corporate", weight: 78 },
      { value: "Startup/SME", weight: 13 },
      { value: "University/PRO", weight: 9 },
    ],
    countryWeights: [
      { value: "SE", weight: 18 },
      { value: "CN", weight: 18 },
      { value: "US", weight: 17 },
      { value: "KR", weight: 13 },
      { value: "DE", weight: 10 },
      { value: "FR", weight: 8 },
      { value: "JP", weight: 7 },
      { value: "GB", weight: 4 },
      { value: "NL", weight: 3 },
      { value: "CH", weight: 2 },
    ],
    titleTemplates: [
      "Beamforming codebook adaptation for millimeter-wave 5G NR base stations",
      "Dynamic network slicing orchestration for ultra-reliable low-latency links",
      "Reconfigurable intelligent surface phase control for 6G sub-THz channels",
      "Non-terrestrial LEO satellite handover protocol with Doppler pre-compensation",
      "Massive MIMO channel estimation using compressed pilot signaling",
      "Energy-efficient sleep-mode scheduling in Open RAN distributed units",
      "Post-quantum key exchange handshake for core mobile network authentication",
      "Integrated sensing and communication waveform for vehicular V2X networks",
    ],
  },
];

const APPLICANTS = {
  Corporate: {
    DE: ["Siemens AG", "Robert Bosch GmbH", "Infineon Technologies AG", "BASF SE", "SAP SE", "Carl Zeiss AG"],
    FR: ["Airbus SAS", "Sanofi SA", "TotalEnergies SE", "Thales SA", "Schneider Electric SE", "Valeo SA"],
    US: ["Qualcomm Inc.", "NVIDIA Corporation", "IBM Corporation", "Applied Materials Inc.", "Johnson & Johnson", "Intel Corporation"],
    CN: ["Huawei Technologies Co., Ltd.", "CATL Co., Ltd.", "BYD Company Limited", "Tencent Technology Co.", "ZTE Corporation"],
    JP: ["Sony Group Corporation", "Toyota Motor Corporation", "Panasonic IP Management", "Tokyo Electron Ltd.", "NEC Corporation"],
    NL: ["ASML Netherlands B.V.", "Koninklijke Philips N.V.", "NXP B.V.", "Signify Holding B.V."],
    CH: ["F. Hoffmann-La Roche AG", "Novartis AG", "ABB Schweiz AG", "STMicroelectronics International N.V."],
    GB: ["AstraZeneca AB", "Arm Limited", "Rolls-Royce plc", "GSK plc"],
    SE: ["Telefonaktiebolaget LM Ericsson", "Scania CV AB", "Sandvik Intellectual Property AB"],
    KR: ["Samsung Electronics Co., Ltd.", "LG Energy Solution, Ltd.", "SK hynix Inc.", "Hyundai Motor Company"],
  },
  "Startup/SME": {
    DE: ["Aleph Alpha GmbH", "Sunfire GmbH", "Marvel Fusion GmbH", "BioNTech Innovation GmbH", "CustomCells Holding GmbH"],
    FR: ["Mistral AI SAS", "Verkor SAS", "Pasqal SAS", "Owkin France SAS", "Genvia SAS"],
    US: ["QuantumScape Corp.", "Groq Inc.", "Cerebras Systems Inc.", "Form Energy Inc.", "Mammoth Biosciences Inc."],
    CN: ["SenseTime Group Ltd.", "Envision AESC Tech", "Horizon Robotics Co.", "Biren Technology Co."],
    JP: ["Preferred Networks Inc.", "Kyulux Inc.", "TBM Co., Ltd.", "Spiber Inc."],
    NL: ["SMART Photonics B.V.", "LeydenJar Technologies B.V.", "QuantWare B.V.", "Lightyear Layer B.V."],
    CH: ["Climeworks AG", "SOPHiA GENETICS SA", "ANYbotics AG", "Bcomp Ltd."],
    GB: ["Graphcore Ltd.", "Oxford Nanopore Technologies", "Wayve Technologies Ltd.", "Tokamak Energy Ltd."],
    SE: ["Northvolt AB", "H2 Green Steel AB", "Einride AB", "Heart Aerospace AB"],
    KR: ["Rebellions Inc.", "FuriosaAI Inc.", "Lunit Inc.", "Standard Energy Inc."],
  },
  "University/PRO": {
    DE: ["Fraunhofer-Gesellschaft e.V.", "Max-Planck-Gesellschaft e.V.", "Technische Universität München", "KIT Karlsruhe"],
    FR: ["CNRS", "CEA - Commissariat à l'énergie atomique", "INSERM", "INRIA"],
    US: ["Massachusetts Institute of Technology", "Stanford University", "Regents of the University of California", "Harvard College"],
    CN: ["Tsinghua University", "Chinese Academy of Sciences", "Peking University", "Zhejiang University"],
    JP: ["University of Tokyo", "RIKEN", "AIST Japan", "Kyoto University"],
    NL: ["Technische Universiteit Delft", "TNO Netherlands", "Eindhoven University of Technology"],
    CH: ["ETH Zürich", "EPFL Lausanne", "Paul Scherrer Institut"],
    GB: ["Oxford University Innovation Ltd.", "Cambridge Enterprise Ltd.", "Imperial College Innovations"],
    SE: ["KTH Royal Institute of Technology", "Chalmers University of Technology", "Karolinska Institutet"],
    KR: ["KAIST", "ETRI Korea", "Seoul National University R&DB Foundation"],
  },
};

const YEAR_WEIGHTS = [
  { value: 2018, weight: 9 },
  { value: 2019, weight: 11 },
  { value: 2020, weight: 12 },
  { value: 2021, weight: 13 },
  { value: 2022, weight: 14 },
  { value: 2023, weight: 15 },
  { value: 2024, weight: 14 },
  { value: 2025, weight: 12 },
];

// Realistic grant maturity factor: older applications have had more years to be examined & granted
const GRANT_MATURITY_BY_PUB_YEAR = {
  2018: 1.05,
  2019: 1.02,
  2020: 0.98,
  2021: 0.92,
  2022: 0.82,
  2023: 0.62,
  2024: 0.28,
  2025: 0.0,
};

function generateDataset(targetRecords = 1000) {
  const records = [];
  let seq = 3401000;

  while (records.length < targetRecords) {
    const domain = pickWeighted(DOMAINS);
    const pubYearA = pickWeighted(YEAR_WEIGHTS).value;
    const filingLag = rng() < 0.65 ? 2 : 1;
    const filingYear = Math.max(2016, Math.min(2024, pubYearA - filingLag));

    const applicantType = pickWeighted(domain.typeWeights).value;
    const applicantCountry = pickWeighted(domain.countryWeights).value;
    const applicantName = pickOne(APPLICANTS[applicantType][applicantCountry]);

    seq += Math.floor(120 + rng() * 1450);
    const pubNr = `EP${seq}`;
    const kindCodeA = rng() < 0.84 ? "A1" : "A2";
    const isEuroPct = rng() < domain.euroPctProb;
    const title = pickOne(domain.titleTemplates);

    // 1. Always emit the EP-A application publication
    records.push({
      pub_nr: pubNr,
      kind_code: kindCodeA,
      doc_stage: "EP-A",
      filing_year: filingYear,
      pub_year: pubYearA,
      applicant_name: applicantName,
      applicant_type: applicantType,
      applicant_country: applicantCountry,
      cpc_section: domain.cpc_section,
      tech_domain: domain.tech_domain,
      title,
      is_euro_pct: isEuroPct,
    });

    // 2. Conditionally emit the corresponding EP-B granted patent (same pub_nr!)
    if (records.length < targetRecords) {
      const maturity = GRANT_MATURITY_BY_PUB_YEAR[pubYearA] ?? 0;
      const grantProb = Math.min(0.92, domain.baseGrantProb * maturity);

      if (rng() < grantProb && pubYearA < 2025) {
        const maxLag = Math.min(3, 2025 - pubYearA);
        const grantLag = Math.max(1, Math.min(maxLag, rng() < 0.45 ? 1 : rng() < 0.8 ? 2 : 3));
        const pubYearB = pubYearA + grantLag;
        const kindCodeB = rng() < 0.9 ? "B1" : "B2";

        records.push({
          pub_nr: pubNr,
          kind_code: kindCodeB,
          doc_stage: "EP-B",
          filing_year: filingYear,
          pub_year: pubYearB,
          applicant_name: applicantName,
          applicant_type: applicantType,
          applicant_country: applicantCountry,
          cpc_section: domain.cpc_section,
          tech_domain: domain.tech_domain,
          title,
          is_euro_pct: isEuroPct,
        });
      }
    }
  }

  return records;
}

const data = generateDataset(1000);
fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
fs.writeFileSync(OUTPUT_PATH, JSON.stringify(data, null, 2), "utf8");

const epA = data.filter((r) => r.doc_stage === "EP-A").length;
const epB = data.filter((r) => r.doc_stage === "EP-B").length;
const uniquePubs = new Set(data.map((r) => r.pub_nr)).size;

console.log(`Generated ${data.length} records -> ${OUTPUT_PATH}`);
console.log(`  EP-A applications : ${epA}`);
console.log(`  EP-B grants       : ${epB}`);
console.log(`  Unique pub_nr     : ${uniquePubs}`);
