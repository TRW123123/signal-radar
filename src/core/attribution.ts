// Required source credits and notices (terms of use read on 17.11.2026, sources of wave 1 added 20.11.2026; details in docs/DATA-TERMS.md).
// Single source of truth for the dashboard: buildSnapshot attaches the matching entries, the footer renders them.
// Wording marked "verbatim" is prescribed by the source and must not be translated or reworded.

import type { SourceAttribution } from './types.ts';
import { RTE_PROVIDER, RTE_SOURCE } from './power-provenance.ts';

export type { AttributionStatus, SourceAttribution } from './types.ts';

export const FRED_NOTICE = 'This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis.';
export const FRED_TERMS_URL = 'https://fred.stlouisfed.org/docs/api/terms_of_use.html';
export const NVD_NOTICE = 'This product uses the NVD API but is not endorsed or certified by the NVD.';
export const GIE_CREDIT = 'GIE AGSI / ALSI platform';
export const EIA_CREDIT = 'U.S. Energy Information Administration (EIA)';
/** verbatim, GFW Terms 3.A.1, with link to https://globalfishingwatch.org */
export const GFW_NOTICE = 'Powered by Global Fishing Watch.';
/** verbatim, CoinGecko Attribution Guide, with link to https://www.coingecko.com */
export const COINGECKO_NOTICE = 'Data provided by CoinGecko';
export const FINGRID_NOTICE = 'Source: Fingrid, data.fingrid.fi';
export const SHADOWSERVER_CREDIT = '© The Shadowserver Foundation';

const GIE_NOTICE = `Gasspeicher- und LNG-Daten: ${GIE_CREDIT} (Gas Infrastructure Europe).`;

export const SOURCE_ATTRIBUTIONS: SourceAttribution[] = [
  { id: 'ec-eu-diesel-price', name: 'Europäische Kommission · GD Energie · Weekly Oil Bulletin', collectors: ['ec-eu-diesel-price'],
    attribution: 'European Commission, DG Energy', attributionUrl: 'https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en',
    license: 'CC BY 4.0, European Commission reuse policy', status: 'active-collector',
    footerNotices: ['European Commission, DG Energy · Weekly Oil Bulletin; EU-27 road diesel with taxes selected and converted from EUR/1000 L to EUR/L by Signal Radar.'],
  },
  { id: 'eia-regular-gasoline-us', name: 'U.S. Energy Information Administration · EMM_EPMR_PTE_NUS_DPG', collectors: ['eia-regular-gasoline-us'],
    attribution: 'U.S. Energy Information Administration', attributionUrl: 'https://www.eia.gov/dnav/pet/pet_pri_gnd_a_epmr_pte_dpgal_w.htm',
    license: 'USGOV_WORKS', status: 'active-collector',
    footerNotices: ['EIA EMM_EPMR_PTE_NUS_DPG, National Regular Retail Gasoline, USD per U.S. gallon including taxes.'],
  },
  { id: 'dwd-de-monthly-temperature', name: 'Deutscher Wetterdienst · Climate Data Center', collectors: ['dwd-de-monthly-temperature'],
    attribution: 'Deutscher Wetterdienst (DWD) · Monthly area mean air temperature', attributionUrl: 'https://opendata.dwd.de/climate_environment/CDC/regional_averages_DE/monthly/air_temperature_mean/',
    license: 'CC BY 4.0', status: 'active-collector',
    footerNotices: ['Deutscher Wetterdienst (DWD) · Climate Data Center, CC BY 4.0. Deutschland-Spalte ausgewählt und für Signal Radar aufbereitet.'],
  },
  { id: 'rba-cash-rate-target', name: 'Reserve Bank of Australia · F1 FIRMMCRTD', collectors: ['rba-cash-rate-target'], attribution: 'Reserve Bank of Australia · F1 FIRMMCRTD', attributionUrl: 'https://www.rba.gov.au/cash-rate-target-overview.html', license: 'CC BY 4.0 · RBA material only', status: 'active-collector', footerNotices: ['Reserve Bank of Australia, F1 FIRMMCRTD. CC BY 4.0. Other F1 columns are excluded.'] },
  { id: 'nsidc-arctic-extent', name: 'NOAA/NSIDC · Sea Ice Index V4 (G02135)', collectors: ['nsidc-arctic-extent'], attribution: 'NOAA/NSIDC · Sea Ice Index V4 (G02135)', attributionUrl: 'https://doi.org/10.7265/a98x-0f50', license: 'NSIDC dataset and subset citation required', status: 'active-collector', footerNotices: ['Fetterer, Knowles, Meier, Savoie, Windnagel and Stafford (2025), Sea Ice Index, Version 4 (G02135), National Snow and Ice Data Center, Boulder, Colorado USA. doi:10.7265/a98x-0f50. Subset: Northern Hemisphere, daily extent.'] },
  { id: 'fao-ffpi', name: 'FAO · Food Price Index (nominal)', collectors: ['fao-ffpi'], attribution: 'Food and Agriculture Organization of the United Nations (FAO), Food Price Index, nominal monthly headline', attributionUrl: 'https://www.fao.org/worldfoodsituation/foodpricesindex', license: 'CC BY 4.0 · FAO corporate database terms (Annex 1)', status: 'active-collector', footerNotices: ['FAO Food Price Index, nominal monthly headline; source: https://www.fao.org/worldfoodsituation/foodpricesindex; CC BY 4.0. Update year and access date in the reading details.'] },
  { id: 'eurostat-job-vacancy-rate-eu', name: 'Eurostat · jvs_q_r21', collectors: ['eurostat-job-vacancy-rate-eu'], attribution: 'Eurostat · jvs_q_r21', attributionUrl: 'https://ec.europa.eu/eurostat/databrowser/view/jvs_q_r21/', license: 'Eurostat reuse with source attribution', status: 'active-collector', footerNotices: ['Eurostat jvs_q_r21, EU-27 B–T, all sizes, JVR, not seasonally adjusted. Selection and presentation: Signal Radar.'] },
  { id: 'eurostat-household-saving-rate-ea21', name: 'Eurostat · teina500', collectors: ['eurostat-household-saving-rate-ea21'], attribution: 'Eurostat · teina500', attributionUrl: 'https://ec.europa.eu/eurostat/databrowser/view/teina500/', license: 'Eurostat reuse with source attribution', status: 'active-collector', footerNotices: ['Eurostat teina500, fixed EA21, households and NPISH, seasonally and calendar adjusted. Selection and presentation: Signal Radar.'] },
  { id: 'eurostat-bankruptcy-declarations-eu', name: 'Eurostat · sts_rb_q', collectors: ['eurostat-bankruptcy-declarations-eu'], attribution: 'Eurostat · sts_rb_q', attributionUrl: 'https://ec.europa.eu/eurostat/databrowser/view/sts_rb_q/', license: 'Eurostat reuse with source attribution', status: 'active-collector', footerNotices: ['Eurostat sts_rb_q, EU-27 BKRT, NACE B–S excluding O and S94, seasonally and calendar adjusted, 2021=100. Selection and presentation: Signal Radar.'] },
  { id: 'eurostat-house-price-index-eu', name: 'Eurostat · prc_hpi_q', collectors: ['eurostat-house-price-index-eu'], attribution: 'Eurostat · prc_hpi_q', attributionUrl: 'https://ec.europa.eu/eurostat/databrowser/view/prc_hpi_q/', license: 'Eurostat reuse with source attribution', status: 'active-collector', footerNotices: ['Eurostat prc_hpi_q, EU-27 total residential purchases, 2015=100. Selection and presentation: Signal Radar.'] },
  { id: 'met-office-hadewp', name: 'Met Office Hadley Centre · HadEWP', collectors: ['met-office-hadewp'], attribution: 'Met Office Hadley Centre · HadEWP', attributionUrl: 'https://www.metoffice.gov.uk/hadobs/hadukp/index.html', license: 'Open Government Licence', status: 'active-collector', footerNotices: ['Met Office Hadley Centre, HadEWP. Contains public sector information licensed under the Open Government Licence. Alexander & Jones (2001), doi:10.1006/asle.2001.0025.'] },
  { id: 'ecb-ea-m3-growth', name: 'Europäische Zentralbank · BSI', collectors: ['ecb-ea-m3-growth'], attribution: 'Europäische Zentralbank · BSI', attributionUrl: 'https://data.ecb.europa.eu/data/datasets/BSI/BSI.M.U2.Y.V.M30.X.I.U2.2300.Z01.A', license: 'ECB reuse with source attribution', status: 'active-collector', footerNotices: ['ECB BSI M.U2.Y.V.M30.X.I.U2.2300.Z01.A, annual growth M3, euro area in changing composition. Selection and presentation: Signal Radar.'] },
  { id: 'ecb-house-purchase-loan-rate', name: 'Europäische Zentralbank · MIR', collectors: ['ecb-house-purchase-loan-rate'], attribution: 'Quelle: Europäische Zentralbank (EZB), MIR', attributionUrl: 'https://data.ecb.europa.eu/data/datasets/MIR/MIR.M.U2.B.A2C.A.R.A.2250.EUR.N', license: 'ESCB standard statistics reuse with source credit', status: 'active-collector', footerNotices: ['ECB statistical series; Signal Radar selects and presents original values, no ECB endorsement.'] },
  { id: 'bis-japan-neer', name: 'BIS · Effective exchange rates', collectors: ['bis-japan-neer'], attribution: 'Bank for International Settlements (BIS)', attributionUrl: 'https://data.bis.org/topics/EER/BIS%2CWS_EER%2C1.0/M.N.B.JP', license: 'BIS data use terms: attribution, no endorsement, no extra charge for the data', status: 'active-collector', footerNotices: ['Original BIS values, unofficial translation and presentation by Signal Radar.'] },
  { id: 'met-office-hadcet', name: 'Met Office Hadley Centre · HadCET', collectors: ['met-office-hadcet'], attribution: 'Met Office Hadley Centre (www.metoffice.gov.uk/hadobs); Parker, Legg & Folland (1992), Int. J. Climatol. 12, 317–342', attributionUrl: 'https://www.metoffice.gov.uk/hadobs/hadcet/terms_and_conditions.html', license: 'Open Government Licence', status: 'active-collector', footerNotices: ['HadCET daily Central England mean temperature, no local data. Source version at integration: v2.1.1.0 plus provisional 2026.'] },
  { id: 'noaa-gml-global-methane', name: 'NOAA GML / INSTAAR · Lan, Thoning & Dlugokencky', collectors: ['noaa-gml-global-methane'], attribution: 'NOAA GML / INSTAAR; Lan, Thoning & Dlugokencky (2022), DOI 10.15138/P8XG-AA10', attributionUrl: 'https://doi.org/10.15138/P8XG-AA10', license: 'Freely available NOAA GML data; source credit', status: 'active-collector', footerNotices: ['Global monthly average in dry air, not the trend. Selection and presentation: Signal Radar.'] },
  { id: 'noaa-conus-precipitation', name: 'NOAA NCEI · Climate at a Glance', collectors: ['noaa-conus-precipitation'],
    attribution: 'NOAA NCEI · Climate at a Glance', attributionUrl: 'https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/',
    license: 'Public U.S. federal data', status: 'active-collector',
    footerNotices: ['NOAA NCEI: monatliches Flächenmittel der Niederschlagshöhe, zusammenhängende USA.'],
  },
  { id: 'eurostat-municipal-waste-eu', name: 'Eurostat · env_wasmun', collectors: ['eurostat-municipal-waste-eu'],
    attribution: 'Eurostat · EU-Siedlungsabfall', attributionUrl: 'https://ec.europa.eu/eurostat/databrowser/view/env_wasmun/',
    license: 'Eurostat-Wiederverwendung mit Quellenangabe', status: 'active-collector',
    footerNotices: ['Eurostat env_wasmun; EU-27, Siedlungsabfall-Aufkommen in kg je Einwohner; Auswahl und Darstellung: Signal Radar.'],
  },
  { id: 'eurostat-road-freight-eu', name: 'Eurostat · road_go_tq_tott', collectors: ['eurostat-road-freight-eu'],
    attribution: 'Eurostat · EU Straßengüterverkehr', attributionUrl: 'https://ec.europa.eu/eurostat/databrowser/view/road_go_tq_tott/',
    license: 'Eurostat-Wiederverwendung mit Quellenangabe', status: 'active-collector',
    footerNotices: ['Eurostat road_go_tq_tott; Quartalswerte, EU-Meldeländer ohne Malta, Stichprobenschätzungen; Darstellung: Signal Radar.'],
  },
  { id: 'eurostat-construction-volume', name: 'Eurostat · sts_copr_m', collectors: ['eurostat-construction-volume'],
    attribution: 'Eurostat · Produktionsindex Baugewerbe', attributionUrl: 'https://ec.europa.eu/eurostat/databrowser/view/sts_copr_m/',
    license: 'Eurostat-Wiederverwendung mit Quellenangabe', status: 'active-collector',
    footerNotices: ['Eurostat sts_copr_m, Deutschland und Frankreich, NACE F, saison- und kalenderbereinigt, je Land 2021=100. Auswahl und Darstellung: Signal Radar.'],
  },
  { id: 'eurostat-producer-prices-eu', name: 'Eurostat · sts_inppd_m', collectors: ['eurostat-producer-prices-eu'],
    attribution: 'Eurostat · EU-27 industrielle Erzeugerpreise im Inland', attributionUrl: 'https://ec.europa.eu/eurostat/databrowser/view/sts_inppd_m/',
    license: 'Eurostat-Wiederverwendung mit Quellenangabe', status: 'active-collector',
    footerNotices: ['Eurostat sts_inppd_m, PRC_PRR_DOM, EU-27 B–D, nicht saisonbereinigt, 2021=100. Auswahl und Darstellung: Signal Radar.'],
  },
  { id: 'eurostat-accommodation-nights-eu', name: 'Eurostat · tour_occ_nim', collectors: ['eurostat-accommodation-nights-eu'],
    attribution: 'Eurostat · EU-27 Übernachtungen', attributionUrl: 'https://ec.europa.eu/eurostat/databrowser/view/tour_occ_nim/',
    license: 'Eurostat-Wiederverwendung mit Quellenangabe', status: 'active-collector',
    footerNotices: ['Eurostat tour_occ_nim; EU-27, I551–I553, In- und Auslandswohnsitz zusammen, rohe Monatsanzahl, 2021=100. Auswahl und Darstellung: Signal Radar.'],
  },
  { id: 'eurostat-business-services-volume-eu', name: 'Eurostat · sts_sepr_m', collectors: ['eurostat-business-services-volume-eu'],
    attribution: 'Eurostat · EU-27 Dienstleistungsproduktion', attributionUrl: 'https://ec.europa.eu/eurostat/databrowser/view/sts_sepr_m/',
    license: 'Eurostat-Wiederverwendung mit Quellenangabe', status: 'active-collector',
    footerNotices: ['Eurostat sts_sepr_m; EU-27, H–N ohne K, ohne Handel, Finanz- und Versicherungsdienste, saison- und kalenderbereinigtes Volumen, 2021=100. Auswahl und Darstellung: Signal Radar.'],
  },
  { id: 'eurostat-retail-volume-eu', name: 'Eurostat · sts_trtu_m', collectors: ['eurostat-retail-volume-eu'],
    attribution: 'Eurostat · EU-27 Einzelhandelsvolumen', attributionUrl: 'https://ec.europa.eu/eurostat/databrowser/view/sts_trtu_m/',
    license: 'Eurostat-Wiederverwendung mit Quellenangabe', status: 'active-collector',
    footerNotices: ['Eurostat sts_trtu_m; EU-27, G47, saison- und kalenderbereinigtes Volumen, 2021=100. Auswahl und Darstellung: Signal Radar.'],
  },
  { id: 'ons-gb-internet-retail-share', name: 'Office for National Statistics · J4MC/DRSI', collectors: ['ons-gb-internet-retail-share'], attribution: 'Office for National Statistics · J4MC/DRSI', attributionUrl: 'https://www.ons.gov.uk/businessindustryandtrade/retailindustry/timeseries/j4mc/drsi', license: 'Open Government Licence v3.0', status: 'active-collector', footerNotices: ['Great Britain internet share of retail sales.'] },
  { id: 'ons-uk-gva', name: 'Office for National Statistics · ECY2/MGDP', collectors: ['ons-uk-gva'],
    attribution: 'Office for National Statistics · Gross Value Added (ECY2)', attributionUrl: 'https://www.ons.gov.uk/economy/grossdomesticproductgdp/timeseries/ecy2/mgdp',
    license: 'Open Government Licence v3.0', status: 'active-collector',
    footerNotices: ['Contains public sector information licensed under the Open Government Licence v3.0. Source: Office for National Statistics, series ECY2.'],
  },
  { id: 'statcan-canada-goods-trade', name: 'Statistics Canada · Canadian international merchandise trade', collectors: ['statcan-canada-goods-trade'],
    attribution: 'Statistics Canada · 12-10-0011-01', attributionUrl: 'https://doi.org/10.25318/1210001101-eng',
    license: 'Statistics Canada Open Licence', status: 'active-collector',
    footerNotices: ['Adapted from Statistics Canada, Canadian international merchandise trade (12-10-0011-01), reference month as displayed. This does not constitute an endorsement by Statistics Canada of this product.'],
  },
  { id: 'statcan-canada-unemployment-rate', name: 'Statistics Canada · Labour Force Survey', collectors: ['statcan-canada-unemployment-rate'], attribution: 'Statistics Canada · 14-10-0287-01', attributionUrl: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1410028701', license: 'Statistics Canada Open Licence', status: 'active-collector', footerNotices: ['Adapted from Statistics Canada, Labour force characteristics, monthly, seasonally adjusted (14-10-0287-01), reference month as displayed. This does not constitute an endorsement by Statistics Canada of this product.'] },
  { id: 'statcan-canada-cpi', name: 'Statistics Canada · Consumer Price Index', collectors: ['statcan-canada-cpi'],
    attribution: 'Statistics Canada · CPI 18-10-0004-01', attributionUrl: 'https://doi.org/10.25318/1810000401-eng',
    license: 'Statistics Canada Open Licence', status: 'active-collector',
    footerNotices: ['Adapted from Statistics Canada, Consumer Price Index, monthly, not seasonally adjusted (18-10-0004-01), reference month as displayed. This does not constitute an endorsement by Statistics Canada of this product.'],
  },
  { id: 'statcan-rail-tonnage', name: 'Statistics Canada · Monthly railway carloadings', collectors: ['statcan-rail-tonnage'],
    attribution: 'Statistics Canada · 23-10-0216-01', attributionUrl: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=2310021601',
    license: 'Statistics Canada Open Licence', status: 'active-collector',
    footerNotices: ['Adapted from Statistics Canada, Monthly railway carloadings (23-10-0216-01), reference month as displayed. This does not constitute an endorsement by Statistics Canada of this product.'],
  },
  { id: 'bts-freight-tsi', name: 'U.S. DOT · Bureau of Transportation Statistics', collectors: ['bts-freight-tsi'],
    attribution: 'U.S. DOT · Bureau of Transportation Statistics', attributionUrl: 'https://data.bts.gov/d/bw6n-ddqk',
    license: 'USGOV_WORKS', status: 'active-collector',
    footerNotices: ['BTS: saisonbereinigter US-Gütertransport-Monatsindex, Monatsmittel 2000 = 100; Eingänge teils geschätzt.'],
  },
  { id: 'nasa-gistemp-v4', name: 'NASA GISS · GISTEMP v4', collectors: ['nasa-gistemp-loti'],
    attribution: 'GISTEMP Team · NASA Goddard Institute for Space Studies', attributionUrl: 'https://data.giss.nasa.gov/gistemp/',
    license: 'Öffentliches NASA-Wissenschaftsprodukt; GISTEMP Team und Lenssen et al. (2024) zitieren', status: 'active-collector',
    footerNotices: ['NASA GISS, GISTEMP v4; Lenssen et al. (2024), doi:10.1029/2023JD040179; Abrufdatum in der Rohreihe.'],
  },
  { id: 'mta-ny-open-data', name: 'MTA / NY Open Data', collectors: ['mta-daily-ridership'],
    attribution: 'MTA / NY Open Data', attributionUrl: 'https://data.ny.gov/d/sayj-mze2',
    license: 'OPEN-NY Terms of Use', status: 'active-collector',
    footerNotices: ['MTA / NY Open Data: getrennte Tagesschätzungen für Bus und U-Bahn; Revisionen möglich.'],
  },
  {
    id: 'fta-ntd', name: 'FTA / National Transit Database', collectors: ['fta-washington-boardings'],
    attribution: 'Federal Transit Administration / National Transit Database', attributionUrl: 'https://www.transit.dot.gov/ntd/monthly-ridership',
    license: 'USGOV_WORKS', status: 'active-collector',
    footerNotices: ['FTA / National Transit Database: angepasste monatliche Einstiege, Washington zugeordnete Full Reporters; Schätzungen und Revisionen möglich.'],
  },
  {
    id: 'eurostat-industrial-production', name: 'Eurostat · sts_inpr_m', collectors: ['eurostat-industrial-production'],
    attribution: 'Eurostat · Industrieproduktion (sts_inpr_m)', attributionUrl: 'https://ec.europa.eu/eurostat/databrowser/view/sts_inpr_m/default/table?lang=en',
    license: 'Eurostat-Wiederverwendung mit Quellenangabe', status: 'active-collector',
    footerNotices: ['Industrieproduktionsindex: Eurostat, sts_inpr_m; saison- und kalenderbereinigt, je Land 2021=100.'],
  },
  {
    id: 'eurostat-gas-consumption-de', name: 'Eurostat · nrg_cb_gasm', collectors: ['eurostat-gas-consumption-de'],
    attribution: 'Eurostat · Erdgasverbrauch Deutschland (nrg_cb_gasm)', attributionUrl: 'https://ec.europa.eu/eurostat/databrowser/view/nrg_cb_gasm/default/table?lang=en',
    license: 'Eurostat-Wiederverwendung mit Quellenangabe', status: 'active-collector',
    footerNotices: ['Deutscher Erdgasverbrauch: Eurostat, nrg_cb_gasm, abgeschlossener Monat in TJ (Brennwert); ungewertet.'],
  },
  {
    id: 'elexon-indo', name: 'Contains BMRS data © Elexon Limited copyright and database right 2026.', collectors: ['elexon-indo'],
    attribution: 'Contains BMRS data © Elexon Limited copyright and database right 2026.', attributionUrl: 'https://www.elexon.co.uk/bsc/data/balancing-mechanism-reporting-agent/copyright-licence-bmrs-data/',
    license: 'BMRS open data', status: 'active-collector',
    footerNotices: ['Contains BMRS data © Elexon Limited copyright and database right 2026.'],
  },
  {
    id: 'boc-fx-usdcad', name: 'Bank of Canada · FXUSDCAD', collectors: ['boc-fx-usdcad'],
    attribution: 'Bank of Canada · FXUSDCAD', attributionUrl: 'https://www.bankofcanada.ca/rates/exchange/daily-exchange-rates/',
    license: 'Bank of Canada Terms of Use', status: 'active-collector',
    footerNotices: ['Bank of Canada: indikativer täglicher USD/CAD-Referenzwert in kanadischen Dollar je US-Dollar; Wert unverändert, Datumsformat vereinheitlicht, keine Billigung.'],
  },
  {
    id: 'neso-intensity-gb', name: 'Carbon Intensity API · NESO and partners', collectors: ['neso-intensity-gb'],
    attribution: 'Carbon Intensity API · NESO and partners', attributionUrl: 'https://www.carbonintensity.org.uk/',
    license: 'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)', status: 'active-collector',
    footerNotices: ['CO₂-Intensität: Carbon Intensity API, NESO und Partner, CC BY 4.0. Aus gemessener Erzeugung geschätzt; als UTC-Intervallende angezeigt.'],
  },
  {
    id: 'noaa-cpc-roni-history', name: 'NOAA Climate Prediction Center · Relative ERSSTv6', collectors: ['noaa-cpc-roni-history'],
    attribution: 'NOAA Climate Prediction Center · Relative ERSSTv6', attributionUrl: 'https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso/roni/',
    license: 'US federal public data; credit NOAA CPC', status: 'active-collector',
    footerNotices: ['NOAA CPC · Relative ERSSTv6, 1991–2020; historische Dreimonatswerte mindestens 180 Tage nach Saisonende, ungewertet.'],
  },
  {
    id: RTE_PROVIDER, name: RTE_SOURCE.sourceName, collectors: [], sourceNameHints: [RTE_SOURCE.sourceName],
    attribution: 'RTE éCO₂mix', attributionUrl: RTE_SOURCE.sourceUrl, license: RTE_SOURCE.license,
    footerNotices: ['Frankreich: nationale Stromdaten von RTE éCO₂mix (ODRÉ), Licence Ouverte 2.0. Viertelstundenwerte zu Stundenmitteln zusammengefasst.'],
    status: 'active-collector',
  },
  {
    id: 'rki', name: 'Robert Koch-Institut', collectors: ['rki-amelag-github', 'rki-are-github', 'rki-sari-github', 'rki-grippeweb-github', 'rki-intensivregister-github'],
    sourceNameHints: ['Robert Koch-Institut', 'RKI'],
    attribution: 'Robert Koch-Institut (RKI)', attributionUrl: 'https://github.com/robert-koch-institut', license: 'CC BY 4.0',
    footerNotices: ['Surveillance-Daten zu Atemwegserkrankungen und Abwasser: Robert Koch-Institut (RKI), lizenziert unter CC BY 4.0.'],
    restrictions: ['Namensnennung'],
    status: 'active-collector',
  },
  {
    id: 'cf-radar', name: 'Cloudflare Radar', collectors: ['cloudflare-radar', 'cf-radar'], sourceNameHints: ['Cloudflare Radar'],
    attribution: 'Cloudflare Radar', attributionUrl: 'https://radar.cloudflare.com/', license: 'CC BY-NC 4.0',
    footerNotices: ['Internetdaten: Cloudflare Radar, lizenziert unter CC BY-NC 4.0 (nicht-kommerzielle Nutzung).'],
    restrictions: ['nur nicht-kommerziell', 'Namensnennung "Cloudflare Radar"'],
    status: 'active-collector',
  },
  {
    id: 'abuse-ch', name: 'abuse.ch (ThreatFox, URLhaus, MalwareBazaar)', collectors: ['threatfox', 'urlhaus', 'malwarebazaar', 'feodo'],
    sourceNameHints: ['abuse.ch', 'ThreatFox', 'URLhaus', 'MalwareBazaar', 'Feodo'],
    attribution: 'abuse.ch', attributionUrl: 'https://abuse.ch/', license: 'abuse.ch-Nutzungsbedingungen, nicht-gewinnorientiert',
    footerNotices: ['Bedrohungsdaten: abuse.ch (ThreatFox, URLhaus, MalwareBazaar), Nutzung nicht-gewinnorientiert.'],
    restrictions: ['kostenlos nur für nicht-gewinnorientierte Zwecke', 'moderates Polling, kein Massen-Harvesting', 'KI-Training nur mit Zustimmung'],
    status: 'active-collector',
  },
  {
    id: 'fred', name: 'FRED (Federal Reserve Bank of St. Louis)', collectors: ['fred', 'fred-csv', 'fred-eggs'], sourceNameHints: ['FRED'],
    attribution: 'FRED, Federal Reserve Bank of St. Louis', attributionUrl: 'https://fred.stlouisfed.org/', license: 'FRED API Terms of Use',
    // first line verbatim; second line: link to the terms because third parties use the dashboard
    footerNotices: [FRED_NOTICE, `Nutzungsbedingungen der FRED-API: ${FRED_TERMS_URL}`],
    restrictions: ['keine FRED-Logos', '"FRED" nicht im Hostnamen', 'Serien mit Drittanbieter-Copyright nur mit Erlaubnis des Rechteinhabers'],
    status: 'active-collector',
  },
  {
    id: 'agsi', name: 'GIE AGSI+', collectors: ['agsi', 'github-gas-storage'], sourceNameHints: ['AGSI'],
    attribution: GIE_CREDIT, attributionUrl: 'https://agsi.gie.eu/', license: 'GIE-Bedingungen, Quellenangabe Pflicht',
    footerNotices: [GIE_NOTICE],
    restrictions: ['ohne Quellenangabe kann GIE den Key deaktivieren'],
    status: 'active-collector',
  },
  {
    id: 'alsi', name: 'GIE ALSI+', collectors: ['alsi'], sourceNameHints: ['ALSI'],
    attribution: GIE_CREDIT, attributionUrl: 'https://alsi.gie.eu/', license: 'GIE-Bedingungen, Quellenangabe Pflicht',
    footerNotices: [GIE_NOTICE],
    restrictions: ['ohne Quellenangabe kann GIE den Key deaktivieren'],
    status: 'active-collector',
  },
  {
    id: 'eia', name: 'U.S. Energy Information Administration',
    collectors: ['eia', 'github-oil-prices', 'github-oil-prices-finance', 'github-gas-henry-hub', 'blackout-energy-prices-github'],
    sourceNameHints: ['EIA'],
    attribution: EIA_CREDIT, attributionUrl: 'https://www.eia.gov/', license: 'US-Regierungsdaten, Quellenangabe EIA',
    footerNotices: [`Energiepreise: ${EIA_CREDIT}. Von Signal Radar aufbereitet; keine offizielle EIA-Darstellung, keine Billigung durch die EIA.`],
    restrictions: ['veränderte Daten nicht als EIA ausgeben', 'keine Endorsement-Andeutung, kein EIA-Logo', 'Rate-Limits nicht umgehen'],
    status: 'active-collector',
  },
  {
    id: 'nvd-cve-api', name: 'NVD (NIST)', collectors: ['nvd-cve-api'], sourceNameHints: ['NVD'],
    attribution: 'National Vulnerability Database (NVD)', attributionUrl: 'https://nvd.nist.gov/', license: 'NVD-Nutzungsbedingungen',
    footerNotices: [NVD_NOTICE],
    restrictions: ['Key nicht weitergeben', 'veränderte Inhalte nicht als "NVD" ausgeben', 'Rate-Limits einhalten'],
    status: 'active-collector',
  },
  {
    id: 'nasa-firms', name: 'NASA FIRMS', collectors: ['nasa-firms'], sourceNameHints: ['FIRMS'],
    attribution: 'NASA FIRMS', attributionUrl: 'https://firms.modaps.eosdis.nasa.gov/', license: 'NASA offene Daten, Quellenangabe',
    footerNotices: ['Feuerdaten: NASA FIRMS (Fire Information for Resource Management System).'],
    restrictions: ['MAP_KEY: max. 5000 Transaktionen je 10 Minuten', 'kein Suomi NPP / VIIRS_SNPP (endet 02.11.2026), NOAA-20/NOAA-21 nutzen'],
    status: 'active-collector',
  },
  {
    id: 'usgs-quakes', name: 'USGS Earthquake Hazards Program', collectors: ['usgs-quakes', 'layer-usgs-quakes'], sourceNameHints: ['USGS'],
    attribution: 'U.S. Geological Survey (USGS)', attributionUrl: 'https://earthquake.usgs.gov/', license: 'gemeinfrei (US-Regierung)',
    footerNotices: [],
    status: 'active-collector',
  },
  {
    id: 'nasa-eonet', name: 'NASA EONET', collectors: ['layer-eonet'], sourceNameHints: ['EONET'],
    attribution: 'NASA EONET', attributionUrl: 'https://eonet.gsfc.nasa.gov/', license: 'NASA offene Daten, Quellenangabe',
    footerNotices: ['Naturereignisse auf der Karte: NASA EONET (Earth Observatory Natural Event Tracker).'],
    status: 'active-collector',
  },
  {
    id: 'gdacs', name: 'GDACS', collectors: ['layer-gdacs'], sourceNameHints: ['GDACS'],
    attribution: 'GDACS', attributionUrl: 'https://www.gdacs.org/', license: 'frei nutzbar mit Quellenangabe "GDACS"',
    footerNotices: ['Katastrophenwarnungen auf der Karte: GDACS (Global Disaster Alert and Coordination System, UN/EU).'],
    status: 'active-collector',
  },
  {
    id: 'ioda', name: 'IODA (Georgia Tech)', collectors: ['layer-ioda-outages'], sourceNameHints: ['IODA (Georgia Tech)'],
    attribution: 'IODA (Georgia Tech)', attributionUrl: 'https://ioda.inetintel.cc.gatech.edu/', license: 'frei für Forschung und Beobachtung, Quellenangabe',
    footerNotices: ['Internet-Störungen auf der Karte: IODA (Internet Outage Detection and Analysis, Georgia Tech).'],
    status: 'active-collector',
  },
  {
    id: 'meteoalarm', name: 'EUMETNET Meteoalarm', collectors: ['layer-meteoalarm'], sourceNameHints: ['Meteoalarm'],
    attribution: 'EUMETNET Meteoalarm', attributionUrl: 'https://meteoalarm.org/', license: 'CC BY 4.0 (MeteoAlarm.Org / EUMETNET)',
    footerNotices: ['EU-Unwetterwarnungen auf der Karte: EUMETNET Meteoalarm (CC BY 4.0).'],
    status: 'active-collector',
  },
  {
    id: 'energy-charts', name: 'Energy-Charts (Fraunhofer ISE)', collectors: ['energy-charts-cbet', 'blackout-grid-bridge'], sourceNameHints: ['Energy-Charts'],
    attribution: 'Energy-Charts (Fraunhofer ISE)', attributionUrl: 'https://api.energy-charts.info/', license: 'CC BY 4.0 (Fraunhofer ISE)',
    footerNotices: ['Strompreise & Grenzflüsse: Energy-Charts (Fraunhofer ISE, CC BY 4.0).'],
    status: 'active-collector',
  },
  {
    id: 'sec-edgar', name: 'SEC EDGAR', collectors: ['sec-edgar'], sourceNameHints: ['SEC EDGAR', 'EDGAR'],
    attribution: 'U.S. Securities and Exchange Commission (SEC EDGAR)', attributionUrl: 'https://www.sec.gov/edgar/search/',
    license: 'US-Regierungsdaten, gemeinfrei; Fair Access',
    footerNotices: [],
    restrictions: ['User-Agent mit Kontaktangabe', 'max. 10 Anfragen/s'],
    status: 'active-collector',
  },
  {
    id: 'acled', name: 'ACLED', collectors: ['acled'], sourceNameHints: ['ACLED'],
    attribution: 'ACLED (Armed Conflict Location & Event Data)', attributionUrl: 'https://acleddata.com',
    license: 'ACLED Terms of Use, nur nicht-kommerziell',
    footerNotices: ['Konfliktdaten: ACLED (Armed Conflict Location & Event Data), https://acleddata.com. Dargestellt sind nur von Signal Radar abgeleitete Wochensummen, keine Einzelereignisse.'],
    restrictions: [
      'nur transformative, nicht rückrechenbare Aggregate öffentlich zeigen, nie Rohereignisse',
      'jede Grafik nennt ACLED prominent mit Link',
      'geteilte Dateien: Quellenspalte mit vollem Namen, Link und Hinweis auf Änderungen',
      'kein Scraping, Logins nicht teilen, kein KI-Training, das ACLED ersetzt',
    ],
    status: 'planned-needs-key',
  },
  {
    id: 'opensky', name: 'The OpenSky Network', collectors: ['opensky'], sourceNameHints: ['OpenSky'],
    attribution: 'The OpenSky Network', attributionUrl: 'https://opensky-network.org/', license: 'nur gemeinnützige Forschung/Lehre; Vereinbarung ausstehend',
    footerNotices: ['Flugdaten: The OpenSky Network, https://opensky-network.org.'],
    restrictions: ['automatische Nutzung in diesem Dienst erst nach schriftlicher Vereinbarung', 'keine Weitergabe der Daten', 'Flugzeugkennungen und Sensorstandorte anonymisieren'],
    status: 'blocked-pending-license',
  },
  {
    id: 'entsoe', name: 'ENTSO-E Transparency Platform', collectors: ['entsoe'], sourceNameHints: ['ENTSO-E'],
    attribution: 'ENTSO-E Transparency Platform', attributionUrl: 'https://transparency.entsoe.eu/',
    license: 'laut Katalog CC BY 4.0; Bedingungen noch nicht gelesen',
    footerNotices: ['Stromnetzdaten: ENTSO-E Transparency Platform.'],
    status: 'pending-terms',
  },
  {
    id: 'gfw', name: 'Global Fishing Watch', collectors: ['gfw'], sourceNameHints: ['Global Fishing Watch'],
    attribution: 'Global Fishing Watch', attributionUrl: 'https://globalfishingwatch.org', license: 'CC BY-NC 4.0 (GFW API Terms)',
    // verbatim (Terms 3.A.1), link to https://globalfishingwatch.org
    footerNotices: [`${GFW_NOTICE} https://globalfishingwatch.org`],
    restrictions: ['nur nicht-kommerziell', 'höchstens 50 000 Requests/Tag'],
    status: 'active-collector',
  },
  {
    id: 'fingrid', name: 'Fingrid Open Data', collectors: ['fingrid'], sourceNameHints: ['Fingrid'],
    attribution: 'Fingrid', attributionUrl: 'https://data.fingrid.fi/', license: 'CC BY 4.0',
    footerNotices: [FINGRID_NOTICE],
    restrictions: ['höchstens 1 Request je 2 Sekunden'],
    status: 'active-collector',
  },
  {
    id: 'ghsa', name: 'GitHub Advisory Database', collectors: ['ghsa'], sourceNameHints: ['GitHub Advisory'],
    attribution: 'GitHub Advisory Database', attributionUrl: 'https://github.com/advisories', license: 'CC BY 4.0',
    footerNotices: ['Sicherheitsmeldungen: GitHub Advisory Database (https://github.com/advisories), CC BY 4.0.'],
    status: 'active-collector',
  },
  {
    id: 'github', name: 'GitHub (REST- und Such-API)', collectors: ['github-rest'], sourceNameHints: ['GitHub Search API', 'GitHub REST API'],
    attribution: 'GitHub', attributionUrl: 'https://github.com/', license: 'GitHub-Nutzungsbedingungen, nur Aggregatzahlen',
    footerNotices: ['Entwicklungsaktivität: GitHub (nur Zählwerte).'],
    restrictions: ['nur Aggregatzahlen, keine Inhalte oder Personendaten'],
    status: 'active-collector',
  },
  {
    id: 'coingecko', name: 'CoinGecko', collectors: ['coingecko'], sourceNameHints: ['CoinGecko'],
    attribution: 'CoinGecko', attributionUrl: 'https://www.coingecko.com', license: 'CoinGecko API Terms',
    // verbatim (CoinGecko Attribution Guide), with link
    footerNotices: [`${COINGECKO_NOTICE} https://www.coingecko.com`],
    restrictions: ['Demo-Kontingent 10 000 Requests/Monat'],
    status: 'active-collector',
  },
  {
    id: 'metaculus', name: 'Metaculus', collectors: ['metaculus'], sourceNameHints: ['Metaculus'],
    attribution: 'Metaculus', attributionUrl: 'https://www.metaculus.com/', license: 'Metaculus Terms of Use',
    footerNotices: ['Prognosefragen: Metaculus (https://www.metaculus.com).'],
    restrictions: ['kein KI-Training', 'kommerzielle Nutzung nur mit Vertrag', 'Erlaubnis für nicht-kommerzielle Nutzung offen (Data-Needs-Formular)'],
    status: 'pending-terms',
  },
  {
    id: 'reddit', name: 'Reddit Data API', collectors: ['reddit-json'], sourceNameHints: ['Reddit'],
    attribution: 'Reddit', attributionUrl: 'https://www.reddit.com/', license: 'Reddit Data API Terms, nur nicht-kommerziell',
    footerNotices: ['Community-Aktivität: Reddit (Data API, nur Zählwerte).'],
    restrictions: ['nur nicht-kommerziell', 'keine gelöschten Inhalte speichern (hier nur Zählwerte)', 'User-Agent im Reddit-Format'],
    status: 'active-collector',
  },
  {
    id: 'shadowserver', name: 'The Shadowserver Foundation', collectors: ['shadowserver'], sourceNameHints: ['Shadowserver'],
    attribution: SHADOWSERVER_CREDIT, attributionUrl: 'https://www.shadowserver.org/', license: 'Shadowserver Terms (aggregierte Daten = Restricted Content)',
    // terms require (1) copyright notice, (2) link, (3) logo for further published distribution; logo not yet shown
    footerNotices: [`Internet-Exposition: ${SHADOWSERVER_CREDIT}, https://www.shadowserver.org/`],
    restrictions: ['Veröffentlichung nur mit Copyright-Hinweis, Link und Shadowserver-Logo', 'Freigabe für das öffentliche Dashboard ungeklärt (Shadowserver fragen)'],
    status: 'pending-terms',
  },
  {
    id: 'otx', name: 'AlienVault OTX', collectors: ['otx'], sourceNameHints: ['AlienVault OTX', 'OTX'],
    attribution: 'AlienVault OTX', attributionUrl: 'https://otx.alienvault.com/', license: 'OTX-Nutzungsbedingungen (nicht lesbar, ungeprüft)',
    footerNotices: ['Bedrohungsmeldungen: AlienVault OTX (Pulse-Zählungen).'],
    status: 'active-collector',
  },
  {
    id: 'aisstream', name: 'aisstream.io', collectors: ['aisstream'], sourceNameHints: ['aisstream'],
    attribution: 'aisstream.io', attributionUrl: 'https://aisstream.io/', license: 'keine Terms-Seite gefunden',
    footerNotices: ['Schiffsdaten: aisstream.io.'],
    status: 'active-collector',
  },
  {
    id: 'faa', name: 'Federal Aviation Administration (FAA)', collectors: ['faa-notam', 'faa-nas'], sourceNameHints: ['FAA'],
    attribution: 'FAA', attributionUrl: 'https://www.faa.gov/', license: 'US-Regierungsdaten, gemeinfrei',
    footerNotices: ['Luftraumdaten: Quelle FAA.'],
    status: 'active-collector',
  },
  {
    id: 'space-track', name: 'Space-Track.org', collectors: ['space-track'], sourceNameHints: ['Space-Track'],
    attribution: 'Space-Track.org', attributionUrl: 'https://www.space-track.org/', license: 'Space-Track User Agreement',
    footerNotices: ['Wiedereintritte: Quelle Space-Track.org (nur Tageszahlen).'],
    restrictions: ['keine Weitergabe der Rohdaten an Dritte', 'Decay-Abfrage höchstens 1×/Tag', '< 30 Requests/min, < 300/h'],
    status: 'active-collector',
  },
  {
    id: 'alerts-in-ua', name: 'alerts.in.ua', collectors: ['alerts-in-ua'], sourceNameHints: ['alerts.in.ua'],
    attribution: 'alerts.in.ua', attributionUrl: 'https://alerts.in.ua/', license: 'keine ausdrückliche Lizenz; Regeln der API-Doku',
    footerNotices: ['Luftalarme Ukraine: alerts.in.ua.'],
    restrictions: ['Token geheim halten, Abruf nur über das Backend', '8–12 Requests/min'],
    status: 'active-collector',
  },
];

/** Match collectors by default. For the mixed grid bridge, honor measured source provenance. */
export function attributionsForSignals(signals: { collector?: string; sourceName?: string; sparkSourceRuns?: readonly (readonly [number, string])[] }[]): SourceAttribution[] {
  const hit = new Set<SourceAttribution>();
  for (const s of signals) {
    if (s.collector === 'blackout-grid-bridge') {
      const currentRte = s.sourceName === RTE_SOURCE.sourceName;
      const historicalSources = new Set(s.sparkSourceRuns?.map(([, source]) => source));
      if (currentRte || historicalSources.has('rte')) {
        const rte = SOURCE_ATTRIBUTIONS.find(a => a.id === RTE_PROVIDER);
        if (rte) hit.add(rte);
      }
      // A graph can include older fallback values alongside a current RTE value.
      if (currentRte && !historicalSources.has('energy-charts')) continue;
    }
    const byCollector = s.collector ? SOURCE_ATTRIBUTIONS.filter((a) => a.collectors.includes(s.collector!)) : [];
    const matches = byCollector.length
      ? byCollector
      : SOURCE_ATTRIBUTIONS.filter((a) => s.sourceName && a.sourceNameHints?.some((h) => s.sourceName!.includes(h)));
    for (const a of matches) hit.add(a);
  }
  return SOURCE_ATTRIBUTIONS.filter((a) => hit.has(a));
}

/** All required footer lines of the given entries, without duplicates, in first-seen order. */
export function footerNoticesFor(attributions: SourceAttribution[]): string[] {
  return [...new Set(attributions.flatMap((a) => a.footerNotices))];
}
