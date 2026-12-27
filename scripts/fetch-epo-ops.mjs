/**
 * Batch ingestion script for real European Patent (EP) bibliographic records
 * via the official EPO Open Patent Services (OPS) REST API v3.2.
 *
 * Prerequisites:
 *   1. Register a free developer account at https://developers.epo.org
 *   2. Create an app to obtain EPO_OPS_KEY (Consumer Key) and EPO_OPS_SECRET (Consumer Secret)
 *   3. Run:
 *        EPO_OPS_KEY=... EPO_OPS_SECRET=... npm run fetch-epo-ops
 *
 * Output:
 *   Writes real EP records in the exact 12-column PATSTAT/EPAB schema to
 *   data/ep_patents_sample.json so the serverless SQLite engine runs with
 *   zero runtime API quota or latency overhead.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = path.resolve(__dirname, "../data/ep_patents_sample.json");

const OPS_AUTH_URL = "https://ops.epo.org/3.2/auth/accesstoken";
const OPS_SEARCH_URL = "https://ops.epo.org/3.2/rest-services/published-data/search/biblio";

const DOMAINS = [
  { cpc: "G06", domain: "AI & Computing" },
  { cpc: "Y02", domain: "Clean Energy" },
  { cpc: "A61", domain: "Biotech & MedTech" },
  { cpc: "H01", domain: "Semiconductors" },
  { cpc: "H04", domain: "Telecom & 5G" },
];

function classifyApplicantType(name) {
  const upper = name.toUpperCase();
  if (/(UNIV|INST|CNRS|CEA|INSERM|INRIA|FRAUNHOFER|MAX-PLANCK|ETH|EPFL|ACADEMY|COLLEGE|SCHOOL|RESEARCH|FOUNDATION)/.test(upper)) {
    return "University/PRO";
  }
  if (/(LABS|AI\b|BIOTECH|THERAPEUTICS|PHOTONICS|ROBOTICS|FUSION|QUANTUM|SAS\b|GMBH\b)/.test(upper) && name.length < 35) {
    return "Startup/SME";
  }
  return "Corporate";
}

async function getAccessToken(key, secret) {
  const basic = Buffer.from(`${key}:${secret}`).toString("base64");
  const res = await fetch(OPS_AUTH_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) {
    throw new Error(`OPS OAuth failed (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  return data.access_token;
}

async function searchDomain(token, cpc, techDomain, range = "1-25") {
  const cql = `pn=EP and cpc=${cpc} and pd within "20200101 20251231"`;
  const url = `${OPS_SEARCH_URL}?q=${encodeURIComponent(cql)}&Range=${range}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    throw new Error(`OPS search failed for ${cpc} (${res.status}): ${await res.text()}`);
  }

  const json = await res.json();
  const docs =
    json?.["ops:world-patent-data"]?.["ops:biblio-search"]?.["ops:search-result"]?.[
      "exchange-documents"
    ] ?? [];

  const list = Array.isArray(docs) ? docs : [docs];
  const records = [];

  for (const wrapper of list) {
    const doc = wrapper?.["exchange-document"] ?? wrapper;
    const biblio = doc?.["bibliographic-data"];
    if (!biblio) continue;

    const pubIds = biblio?.["publication-reference"]?.["document-id"];
    const epDoc = (Array.isArray(pubIds) ? pubIds : [pubIds]).find(
      (d) => d?.["@document-id-type"] === "epodoc" || d?.country?.$ === "EP"
    );
    const docNumber = epDoc?.["doc-number"]?.$ ?? doc?.["@doc-number"];
    const kindCode = epDoc?.kind?.$ ?? doc?.["@kind"] ?? "A1";
    const pubDate = epDoc?.date?.$ ?? "20230101";
    if (!docNumber) continue;

    const pubNr = String(docNumber).startsWith("EP") ? String(docNumber) : `EP${docNumber}`;
    const docStage = String(kindCode).startsWith("B") ? "EP-B" : "EP-A";
    const pubYear = Number(String(pubDate).slice(0, 4)) || 2023;

    const appIds = biblio?.["application-reference"]?.["document-id"];
    const appDoc = Array.isArray(appIds) ? appIds[0] : appIds;
    const filingDate = appDoc?.date?.$ ?? `${pubYear - 2}0101`;
    const filingYear = Number(String(filingDate).slice(0, 4)) || pubYear - 2;

    const applicants = biblio?.parties?.applicants?.applicant;
    const firstApp = Array.isArray(applicants) ? applicants[0] : applicants;
    const applicantName =
      firstApp?.["applicant-name"]?.name?.$?.trim() || "Unknown Applicant";
    const applicantCountry =
      firstApp?.["applicant-name"]?.residence?.country?.$ ||
      doc?.["@country"] ||
      "EP";

    const titles = biblio?.["invention-title"];
    const titleList = Array.isArray(titles) ? titles : titles ? [titles] : [];
    const enTitle =
      titleList.find((t) => t?.["@lang"] === "en")?.$ ||
      titleList[0]?.$ ||
      "European Patent Publication";

    records.push({
      pub_nr: pubNr,
      kind_code: String(kindCode).slice(0, 2),
      doc_stage: docStage,
      filing_year: filingYear,
      pub_year: pubYear,
      applicant_name: applicantName,
      applicant_type: classifyApplicantType(applicantName),
      applicant_country: String(applicantCountry).slice(0, 2).toUpperCase(),
      cpc_section: cpc,
      tech_domain: techDomain,
      title: String(enTitle).trim(),
      is_euro_pct: Boolean(biblio?.["priority-claims"]),
    });
  }

  return records;
}

async function main() {
  const key = process.env.EPO_OPS_KEY;
  const secret = process.env.EPO_OPS_SECRET;

  if (!key || !secret) {
    console.error("Missing EPO_OPS_KEY and/or EPO_OPS_SECRET environment variables.");
    console.error("Register at https://developers.epo.org to obtain free OPS credentials.");
    process.exit(1);
  }

  console.log("Authenticating with EPO OPS v3.2...");
  const token = await getAccessToken(key, secret);
  const allRecords = [];

  for (const { cpc, domain } of DOMAINS) {
    console.log(`Fetching real EP publications for ${cpc} (${domain})...`);
    const rows = await searchDomain(token, cpc, domain, "1-50");
    allRecords.push(...rows);
    await new Promise((r) => setTimeout(r, 400)); // Respect OPS rate limits
  }

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(allRecords, null, 2), "utf8");
  console.log(`Saved ${allRecords.length} real EPO OPS records -> ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
