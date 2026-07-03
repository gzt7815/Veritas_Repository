const DATA = window.NBA_DATA;
const teams = DATA.teams;

const state = {
  view: "home",
  selectedTeamIds: [],
  playerRoutes: {},
  pickRoutes: {},
  ruleTopic: "overview",
  ruleConsoleCollapsed: true,
  validationLogs: [],
  scrollPositions: {}
};

const leagueRules = {
  season: "2026-27 预测",
  salaryCap: 165.0,
  taxLine: 201.0,
  firstApron: 209.0,
  secondApron: 222.0,
  rosterCharge: 1.3
};

const ruleTopics = [
  {
    id: "overview",
    label: "总览",
    title: "先判断球队所在区间，再看交易动作",
    summary: "NBA 是软工资帽体系。球队可以通过鸟权、特例和薪资匹配超过工资帽，但越接近第一、第二土豪线，交易、签约和选秀权操作越受限制。",
    checkpoints: [
      "交易前先看球队总薪资落在哪一档：工资帽以下、税线以上、第一土豪线以上或第二土豪线以上。",
      "薪资匹配看的是接收薪资上限，不是交易价值是否公平。",
      "选秀权、年轻球员和现金补偿解决价值问题，不能解决硬性的薪资匹配失败。",
      "真实交易仍要核查合同奖金、交易限制日期、保护条款和联盟正式批准。"
    ],
    simulatorHook: "模拟器右下角的核定日志会逐队写出通过或失败原因。"
  },
  {
    id: "matching",
    label: "薪资匹配",
    title: "工资帽以上球队需要用送出薪资换接收额度",
    summary: "当球队没有足够工资帽空间时，交易能吃进多少薪资主要由送出薪资、是否交税、是否越过土豪线决定。",
    checkpoints: [
      "送出薪资为 0 时，只能依靠工资帽空间或可用交易特例吸收合同。",
      "非交税球队送出低薪合同时通常更宽松，送出大合同后按更接近比例匹配。",
      "交税球队匹配空间收窄，模拟器采用 110% 加 25 万美元的口径。",
      "第一土豪线以上球队在本模拟中只允许接收送出薪资加 25 万美元。"
    ],
    simulatorHook: "选择球员后，每张球队卡会显示送出、接收和可接收上限。"
  },
  {
    id: "exceptions",
    label: "交易特例",
    title: "交易特例可以吸收合同，但不能和球员薪资混用",
    summary: "交易特例通常来自此前交易中送出薪资大于接收薪资的差额。它像一个临时额度，可以吃进符合金额的合同。",
    checkpoints: [
      "交易特例只能用于接收球员薪资，不能打包多个特例去吃一个更大的合同。",
      "交易特例不能和本次送出的球员薪资合并计算。",
      "特例有到期日和具体金额，当前项目只录入了部分球队的估算特例。",
      "如果球队还有工资帽空间，模拟器会优先把空间和最大可用特例作为吸收额度。"
    ],
    simulatorHook: "球队参考信息里的“交易特例”会显示本项目已录入的可用额度。"
  },
  {
    id: "aprons",
    label: "土豪线",
    title: "第一、第二土豪线是阵容操作的高压区",
    summary: "新 CBA 强化了高薪球队限制。第一土豪线会带来硬帽和交易限制，第二土豪线会进一步限制吃薪、聚合薪资和部分资产操作。",
    checkpoints: [
      "第一土豪线以上球队需要更严格地控制接收薪资，避免触发硬帽或失去操作工具。",
      "第二土豪线以上球队在本模拟中不能吃进更多薪资。",
      "第二土豪线以上球队在本模拟中不能聚合多名球员薪资完成交易匹配。",
      "越线后的影响不只是一笔交易，还会牵连中产、买断市场、现金和未来首轮灵活性。"
    ],
    simulatorHook: "财务快照会显示交易前后距离第一、第二土豪线的差额。"
  },
  {
    id: "picks",
    label: "选秀资产",
    title: "选秀权解决谈判价值，但要先确认能不能交易",
    summary: "首轮、次轮、互换权和保护条款决定谈判筹码质量。可交易性还受七年规则、连续未来首轮限制和既有欠债影响。",
    checkpoints: [
      "保护越轻、年份越近、来源越弱队，选秀权通常越值钱。",
      "连续未来首轮限制会阻止球队把相邻年份的未来首轮都交易出去。",
      "互换权不是直接得到一个签，而是得到选择更有利顺位的权利。",
      "当前项目只把台账中有来源说明的选秀权标为可交易，机械生成资产会降级为待核验。"
    ],
    simulatorHook: "选秀资产列表里会显示来源、保护、信心等级和模拟交易价值。"
  }
];

const draftDataMeta = {
  updatedAt: "2026-06-26",
  mode: "verified-ledger",
  note: "旧数据中机械生成的未来自有签已降级为待核验占位；只有台账内带来源的资产作为已核验可交易签。"
};

const draftPickLedger = [
  {
    id: "nyk-2029-sac-2nd-reported",
    owner: "NYK",
    year: 2029,
    round: 2,
    source: "SAC",
    label: "2029 SAC 次轮",
    protection: "来自 2026 选秀夜 NYK/HOU 换签报道，具体保护待官方交易细节确认",
    acquisition: "NYK 送出 2026 No.31/No.55，得到 No.39/No.52 与 SAC 未来次轮",
    confidence: "reported",
    sourceUrl: "https://nypost.com/2026/06/24/sports/knicks-trade-back-again-to-open-second-round-of-2026-nba-draft/"
  },
  {
    id: "cha-2033-min-1st-unprotected-reported",
    owner: "CHA",
    year: 2033,
    round: 1,
    source: "MIN",
    label: "2033 MIN 首轮",
    protection: "无保护（报道口径）",
    acquisition: "LaMelo Ball / Josh Green 至 MIN 交易的一部分",
    confidence: "reported",
    sourceUrl: "https://nypost.com/2026/06/25/betting/shocking-lamelo-ball-trade-boosts-timberwolves-nba-championship-odds/"
  },
  {
    id: "mem-2027-best-uta-min-cle-1st-reported",
    owner: "MEM",
    year: 2027,
    round: 1,
    source: "UTA/MIN/CLE",
    label: "2027 UTA/MIN/CLE 最有利首轮",
    protection: "受 2027 新乐透规则影响，UTA 可能无法落入前五",
    acquisition: "Jaren Jackson Jr. 交易相关报道口径",
    confidence: "reported",
    sourceUrl: "https://www.sbnation.com/nba-finals/1116210/nba-finals-2026-spurs-roster-construction-draft-lottery-reform-rules"
  }
];

const nbaTeamIds = {
  atl: "1610612737",
  bos: "1610612738",
  bkn: "1610612751",
  cha: "1610612766",
  chi: "1610612741",
  cle: "1610612739",
  dal: "1610612742",
  den: "1610612743",
  det: "1610612765",
  gsw: "1610612744",
  hou: "1610612745",
  ind: "1610612754",
  lac: "1610612746",
  lal: "1610612747",
  mem: "1610612763",
  mia: "1610612748",
  mil: "1610612749",
  min: "1610612750",
  nop: "1610612740",
  nyk: "1610612752",
  okc: "1610612760",
  orl: "1610612753",
  phi: "1610612755",
  phx: "1610612756",
  por: "1610612757",
  sac: "1610612758",
  sas: "1610612759",
  tor: "1610612761",
  uta: "1610612762",
  was: "1610612764"
};

const playerHeadshotIds = {
  "Aaron Gordon": "203932",
  "Alex Caruso": "1627936",
  "Al Horford": "201143",
  "Anthony Davis": "203076",
  "Anthony Edwards": "1630162",
  "Austin Reaves": "1630559",
  "Bam Adebayo": "1628389",
  "Bruce Brown": "1628971",
  "Cade Cunningham": "1630595",
  "Cameron Johnson": "1629661",
  "Chet Holmgren": "1631096",
  "Christian Braun": "1631128",
  "Dalano Banton": "1630625",
  "Devin Booker": "1626164",
  "Dereck Lively II": "1641726",
  "Derrick White": "1628401",
  "Donovan Mitchell": "1628378",
  "Draymond Green": "203110",
  "Giannis Antetokounmpo": "203507",
  "Ja Morant": "1629630",
  "Jalen Brunson": "1628973",
  "Jalen Williams": "1631114",
  "Jamal Murray": "1627750",
  "Jaren Jackson Jr.": "1628991",
  "Jaylen Brown": "1627759",
  "Jayson Tatum": "1628369",
  "Jeremy Sochan": "1631110",
  "Jimmy Butler": "202710",
  "Josh Hart": "1628404",
  "Julius Randle": "203944",
  "Karl-Anthony Towns": "1626157",
  "Kevin Durant": "201142",
  "Kevin McCullar Jr.": "1641755",
  "Kristaps Porzingis": "204001",
  "LaMelo Ball": "1630163",
  "Landry Shamet": "1629013",
  "LeBron James": "2544",
  "Luka Garza": "1630568",
  "Mikal Bridges": "1628969",
  "Miles McBride": "1630540",
  "Mitchell Robinson": "1629011",
  "Michael Porter Jr.": "1629008",
  "Nikola Jokic": "203999",
  "Nikola Jokić": "203999",
  "OG Anunoby": "1628384",
  "Paolo Banchero": "1631094",
  "Payton Pritchard": "1630202",
  "Ron Harper Jr.": "1631199",
  "Rudy Gobert": "203497",
  "Shai Gilgeous-Alexander": "1628983",
  "Stephen Curry": "201939",
  "Tim Hardaway Jr.": "203501",
  "Trae Young": "1629027",
  "Tyler Herro": "1629639",
  "Tyler Kolek": "1642278",
  "Tyrese Haliburton": "1630169",
  "Victor Wembanyama": "1641705",
  "Zion Williamson": "1629627"
};

const playerNameCn = {
  "Giannis Antetokounmpo": "扬尼斯-阿德托昆博",
  "Shai Gilgeous-Alexander": "谢伊-吉尔杰斯-亚历山大",
  "Jayson Tatum": "杰森-塔图姆",
  "Jaylen Brown": "杰伦-布朗",
  "Nikola Jokić": "尼古拉-约基奇",
  "Nikola Jokic": "尼古拉-约基奇",
  "Jamal Murray": "贾马尔-穆雷",
  "Aaron Gordon": "阿龙-戈登",
  "Christian Braun": "克里斯蒂安-布劳恩",
  "Bruce Brown": "布鲁斯-布朗",
  "Cameron Johnson": "卡梅伦-约翰逊",
  "Tim Hardaway Jr.": "小蒂姆-哈达威",
  "DaRon Holmes II": "达龙-霍姆斯二世",
  "Curtis Jones": "柯蒂斯-琼斯",
  "Stephen Curry": "斯蒂芬-库里",
  "Draymond Green": "德雷蒙德-格林",
  "Jimmy Butler": "吉米-巴特勒",
  "LeBron James": "勒布朗-詹姆斯",
  "Austin Reaves": "奥斯汀-里夫斯",
  "Kevin Durant": "凯文-杜兰特",
  "Devin Booker": "德文-布克",
  "Anthony Edwards": "安东尼-爱德华兹",
  "Rudy Gobert": "鲁迪-戈贝尔",
  "LaMelo Ball": "拉梅洛-鲍尔",
  "Shai Gilgeous Alexander": "谢伊-吉尔杰斯-亚历山大",
  "Chet Holmgren": "切特-霍姆格伦",
  "Jalen Williams": "杰伦-威廉姆斯",
  "Alex Caruso": "亚历克斯-卡鲁索",
  "Jalen Brunson": "杰伦-布伦森",
  "Karl-Anthony Towns": "卡尔-安东尼-唐斯",
  "Mikal Bridges": "米卡尔-布里奇斯",
  "OG Anunoby": "OG-阿奴诺比",
  "Josh Hart": "约什-哈特",
  "Donovan Mitchell": "多诺万-米切尔",
  "Cade Cunningham": "凯德-坎宁安",
  "Tyrese Haliburton": "泰瑞斯-哈利伯顿",
  "Ja Morant": "贾-莫兰特",
  "Jaren Jackson Jr.": "小贾伦-杰克逊",
  "Bam Adebayo": "巴姆-阿德巴约",
  "Tyler Herro": "泰勒-希罗",
  "Paolo Banchero": "保罗-班凯罗",
  "Zion Williamson": "蔡恩-威廉森",
  "Trae Young": "特雷-杨",
  "Victor Wembanyama": "维克托-文班亚马",
  "Kristaps Porzingis": "克里斯塔普斯-波尔津吉斯",
  "Payton Pritchard": "佩顿-普理查德",
  "Al Horford": "艾尔-霍福德"
};

const salaryOverrides = {
  "Giannis Antetokounmpo": 58.5,
  "Shai Gilgeous-Alexander": 38.3,
  "Jayson Tatum": 59.3,
  "Jaylen Brown": 57.1,
  "Derrick White": 28.1,
  "Jrue Holiday": 32.4,
  "Nikola Jokic": 59.0,
  "Jamal Murray": 46.4,
  "Aaron Gordon": 23.8,
  "Christian Braun": 4.9,
  "Bruce Brown": 2.3,
  "Cameron Johnson": 23.6,
  "Tim Hardaway Jr.": 16.2,
  "Stephen Curry": 62.6,
  "Draymond Green": 25.9,
  "Jimmy Butler": 52.4,
  "LeBron James": 56.0,
  "Austin Reaves": 14.9,
  "Kevin Durant": 54.7,
  "Devin Booker": 57.1,
  "Anthony Edwards": 46.4,
  "Rudy Gobert": 46.7,
  "Jaden McDaniels": 26.1,
  "Naz Reid": 14.0,
  "LaMelo Ball": 37.9,
  "Chet Holmgren": 39.0,
  "Jalen Williams": 39.0,
  "Alex Caruso": 20.5,
  "Jalen Brunson": 37.7,
  "Karl-Anthony Towns": 57.3,
  "Mikal Bridges": 26.6,
  "OG Anunoby": 42.5,
  "Josh Hart": 19.5,
  "Mitchell Robinson": 13.0,
  "Miles McBride": 4.3,
  "Tyler Kolek": 2.3,
  "Landry Shamet": 2.9,
  "Donovan Mitchell": 46.4,
  "Evan Mobley": 39.4,
  "Darius Garland": 39.4,
  "Jarrett Allen": 20.0,
  "Cade Cunningham": 46.4,
  "Tyrese Haliburton": 45.7,
  "Pascal Siakam": 45.6,
  "Andrew Nembhard": 18.1,
  "Ja Morant": 42.2,
  "Jaren Jackson Jr.": 25.3,
  "Desmond Bane": 38.7,
  "Bam Adebayo": 37.1,
  "Tyler Herro": 33.0,
  "Andrew Wiggins": 28.2,
  "Terry Rozier": 26.6,
  "Paolo Banchero": 39.0,
  "Franz Wagner": 38.7,
  "Jalen Suggs": 35.0,
  "Zion Williamson": 39.4,
  "CJ McCollum": 30.7,
  "Trae Young": 45.9,
  "Dejounte Murray": 29.5,
  "Victor Wembanyama": 13.4,
  "Kristaps Porzingis": 30.7,
  "Payton Pritchard": 7.2,
  "Al Horford": 9.5,
  "Joel Embiid": 57.6,
  "Paul George": 51.7,
  "Tyrese Maxey": 39.6,
  "Luka Doncic": 49.8,
  "Luka Dončić": 49.8,
  "Anthony Davis": 62.8,
  "Kyrie Irving": 44.1,
  "Klay Thompson": 16.7,
  "Nikola Vucevic": 21.5,
  "Nikola Vučević": 21.5,
  "Zach LaVine": 48.9,
  "Scottie Barnes": 38.7,
  "RJ Barrett": 27.7,
  "Immanuel Quickley": 32.5,
  "Domantas Sabonis": 46.5,
  "De'Aaron Fox": 37.1,
  "DeMar DeRozan": 26.6,
  "Alperen Sengun": 38.7,
  "Alperen Şengün": 38.7,
  "Fred VanVleet": 44.9,
  "Jalen Green": 33.3,
  "Jabari Smith Jr.": 9.8,
  "Devin Vassell": 27.0,
  "Keldon Johnson": 17.5,
  "Bradley Beal": 0,
  "Jalen Duren": 6.5,
  "Ausar Thompson": 8.8,
  "Tobias Harris": 26.6,
  "Jerami Grant": 34.2,
  "Deandre Ayton": 35.6,
  "Scoot Henderson": 11.2,
  "Lauri Markkanen": 46.4,
  "John Collins": 26.6,
  "Jordan Clarkson": 14.3,
  "Jordan Poole": 31.8,
  "Kyle Kuzma": 23.5,
  "Brandon Miller": 11.4,
  "Miles Bridges": 26.6,
  "Josh Giddey": 8.4
};

const teamExceptionBook = {
  bos: { exceptions: [{ name: "交易特例", amount: 11.0 }], note: "高薪争冠队，重点关注第二土豪线。" },
  den: { exceptions: [{ name: "交易特例", amount: 5.3 }], note: "高薪争冠队，第二土豪线规则较敏感。" },
  gsw: { exceptions: [{ name: "交易特例", amount: 8.8 }], note: "第二土豪线风险较高，限制聚合薪资。" },
  phx: { exceptions: [], note: "第二土豪线风险较高，特例使用受限。" },
  lal: { exceptions: [{ name: "交易特例", amount: 4.7 }], note: "第一土豪线附近，回收薪资要留缓冲。" },
  okc: { exceptions: [{ name: "交易特例", amount: 8.4 }], note: "资产充足，续约期后需留意薪资跳升。" },
  was: { exceptions: [{ name: "交易特例", amount: 12.4 }], note: "重建队，吃薪资换资产的弹性较高。" },
  bkn: { exceptions: [{ name: "交易特例", amount: 23.3 }], note: "可用薪资空间和交易特例都值得核查。" },
  hou: { exceptions: [{ name: "交易特例", amount: 10.9 }], note: "年轻核心续约前后，薪资弹性变化大。" }
};

const wordNameCn = {
  jr: "小", ii: "二世", iii: "三世", iv: "四世",
  alex: "亚历克斯", al: "艾尔", anthony: "安东尼", austin: "奥斯汀",
  bam: "巴姆", bruce: "布鲁斯", cameron: "卡梅伦", christian: "克里斯蒂安",
  chris: "克里斯", cade: "凯德", chet: "切特", dalano: "达拉诺",
  derrick: "德里克", devin: "德文", donovan: "多诺万", draymond: "德雷蒙德",
  jalen: "杰伦", jaylen: "杰伦", jayson: "杰森", jamal: "贾马尔",
  jared: "贾里德", jaren: "贾伦", jimmy: "吉米", josh: "约什",
  kevin: "凯文", karl: "卡尔", kristaps: "克里斯塔普斯", lamelo: "拉梅洛",
  lebron: "勒布朗", luka: "卢卡", michael: "迈克尔", mikal: "米卡尔",
  nikola: "尼古拉", paolo: "保罗", payton: "佩顿", rudy: "鲁迪",
  scoot: "斯库特", shai: "谢伊", stephen: "斯蒂芬", tim: "蒂姆",
  trae: "特雷", tyler: "泰勒", tyrese: "泰瑞斯", victor: "维克托",
  zion: "蔡恩", banton: "班顿", brown: "布朗", curry: "库里",
  davis: "戴维斯", edwards: "爱德华兹", gordon: "戈登", green: "格林",
  haliburton: "哈利伯顿", hardaway: "哈达威", herro: "希罗", holmgren: "霍姆格伦",
  jokic: "约基奇", johnson: "约翰逊", morant: "莫兰特", murray: "穆雷",
  porter: "波特", porzingis: "波尔津吉斯", pritchard: "普理查德",
  reaves: "里夫斯", tatum: "塔图姆", towns: "唐斯", wembanyama: "文班亚马",
  white: "怀特", williamson: "威廉森", williams: "威廉姆斯"
};

const app = document.getElementById("app");
const reportDialog = document.getElementById("tradeReport");
const reportBody = document.getElementById("reportBody");
const playerDialog = document.getElementById("playerDialog");
const playerDialogBody = document.getElementById("playerDialogBody");
const playerHoverPortal = document.getElementById("playerHoverPortal");

const hasHttpOrigin = window.location.protocol === "http:" || window.location.protocol === "https:";
const defaultLlmEndpoint = hasHttpOrigin ? "/api/evaluate-trade" : "";
const defaultDataEndpoint = hasHttpOrigin ? "/api/latest-data" : "";
window.TRADE_LLM_ENDPOINT = window.TRADE_LLM_ENDPOINT || defaultLlmEndpoint;
window.TRADE_DATA_ENDPOINT = window.TRADE_DATA_ENDPOINT || defaultDataEndpoint;

const localBackendPorts = Array.from({ length: 11 }, (_, index) => 4173 + index);

const currency = (value) => `$${value.toFixed(1)}M`;
const signedCurrency = (value) => `${value >= 0 ? "+" : "-"}${currency(Math.abs(value))}`;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function uniqueValues(values) {
  return [...new Set(values.filter(Boolean))];
}

function isLocalHostname(hostname) {
  return ["127.0.0.1", "localhost", "::1"].includes(hostname);
}

function absoluteUrl(endpoint) {
  try {
    return new URL(endpoint, window.location.href).href;
  } catch {
    return endpoint;
  }
}

function localApiCandidates(pathname) {
  if (!hasHttpOrigin || !isLocalHostname(window.location.hostname)) return [];
  return localBackendPorts.flatMap((candidatePort) => [
    `http://127.0.0.1:${candidatePort}${pathname}`,
    `http://localhost:${candidatePort}${pathname}`
  ]);
}

function endpointCandidates(endpoint, pathname) {
  const candidates = [absoluteUrl(endpoint)];
  if (endpoint.startsWith("/") || isLocalHostname(window.location.hostname)) {
    candidates.push(...localApiCandidates(pathname));
  }
  return uniqueValues(candidates);
}

async function responseErrorMessage(response) {
  const fallback = `HTTP ${response.status}`;
  let text = "";
  try {
    text = await response.text();
  } catch {
    return fallback;
  }
  if (!text) return fallback;
  try {
    const body = JSON.parse(text);
    return body.summary || body.message || body.error?.message || fallback;
  } catch {
    return text.trim() || fallback;
  }
}

function looksLikeStaticApiMiss(response, message) {
  return [403, 404, 405].includes(response.status)
    && /^(Forbidden|Not found|Cannot POST|Method not allowed)$/i.test(message);
}

async function postJsonWithEndpointFallback(endpoint, pathname, payload) {
  const candidates = endpointCandidates(endpoint, pathname);
  let lastError = null;
  let sawStaticApiMiss = false;
  let sawNetworkFailure = false;

  for (let index = 0; index < candidates.length; index += 1) {
    const candidate = candidates[index];
    try {
      const response = await fetch(candidate, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        return {
          endpoint: candidate,
          fallbackUsed: candidate !== candidates[0],
          result: await response.json()
        };
      }

      const message = await responseErrorMessage(response);
      if (looksLikeStaticApiMiss(response, message) && index < candidates.length - 1) {
        sawStaticApiMiss = true;
        lastError = new Error(`${message} (${candidate})`);
        continue;
      }
      throw new Error(message);
    } catch (error) {
      lastError = error;
      if (error instanceof TypeError) sawNetworkFailure = true;
      if (index < candidates.length - 1) continue;
      break;
    }
  }

  if (sawStaticApiMiss && sawNetworkFailure) {
    throw new Error("当前页面所在服务没有模型 API，且未在 4173-4183 端口找到 node server.mjs 后端。请重新运行 start-groq.cmd，并保持启动窗口打开。");
  }
  throw lastError || new Error("未找到可用的大模型评价后端。请确认 node server.mjs 正在运行。");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function normalizeName(name) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z]/g, "")
    .toLowerCase();
}

function lookupByName(record, name) {
  if (Object.prototype.hasOwnProperty.call(record, name)) return record[name];
  const target = normalizeName(name);
  const hit = Object.entries(record).find(([key]) => normalizeName(key) === target);
  return hit ? hit[1] : undefined;
}

function roughCnName(name) {
  const cleaned = name.replace(/\./g, "");
  const parts = cleaned.split(/\s+|-/).filter(Boolean);
  const words = parts.map((part) => {
    const key = normalizeName(part);
    return wordNameCn[key] || "暂译";
  });
  return words.join("-");
}

function displayPlayerName(player) {
  const cn = lookupByName(playerNameCn, player.name);
  return cn ? `${cn}（${player.name}）` : player.name;
}

function playerInitials(player) {
  return player.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function teamLogoUrl(team) {
  const nbaId = nbaTeamIds[team.id];
  return nbaId ? `https://cdn.nba.com/logos/nba/${nbaId}/primary/L/logo.svg` : "";
}

function playerHeadshotUrl(player) {
  const playerId = lookupByName(playerHeadshotIds, player.name);
  return playerId ? `https://cdn.nba.com/headshots/nba/latest/260x190/${playerId}.png` : "";
}

function renderTeamLogo(team, className = "team-logo") {
  const url = teamLogoUrl(team);
  return `
    <span class="${className}" style="--team-color:${team.color}">
      ${url ? `<img src="${url}" alt="${team.code} logo" loading="lazy" onerror="this.remove()">` : ""}
      <b>${team.code}</b>
    </span>
  `;
}

function renderPlayerPhoto(player) {
  const url = playerHeadshotUrl(player);
  return `
    <span class="player-photo">
      <span>${escapeHtml(playerInitials(player))}</span>
      ${url ? `<img src="${url}" alt="${escapeHtml(player.name)} headshot" loading="lazy" onerror="this.remove()">` : ""}
    </span>
  `;
}

function playerMetrics(player) {
  const isGuard = player.pos.includes("G");
  const isForward = player.pos.includes("F");
  const isCenter = player.pos.includes("C");
  const starLift = clamp((player.rating - 70) / 25, 0, 1);
  const athleticLift = clamp((player.upside - player.risk + 35) / 90, 0, 1);
  const ageCurve = player.age <= 24 ? 0.04 : player.age >= 33 ? -0.06 : 0;
  return {
    usage: clamp(14 + starLift * 18 + (isGuard ? 2 : 0), 12, 35),
    trueShooting: clamp(52 + starLift * 8 + ageCurve * 100, 49, 66),
    assistRate: clamp((isGuard ? 17 : isForward ? 10 : 6) + starLift * 12, 4, 38),
    reboundRate: clamp((isCenter ? 15 : isForward ? 9 : 5) + starLift * 6, 3, 24),
    stockRate: clamp((isCenter ? 3.4 : isForward ? 2.3 : 1.7) + starLift * 1.8, 1, 6),
    dunk: clamp((isCenter ? 58 : isForward ? 45 : 28) + athleticLift * 42 + starLift * 12, 10, 99),
    bpm: clamp((player.rating - 75) * 0.42 + (player.upside - player.risk) * 0.025, -4, 10),
    tradeValue: clamp(player.rating * 1.1 + player.upside * 0.48 - player.risk * 0.35 - salaryFor(player) * 0.12, 20, 130)
  };
}

function allPlayers() {
  return teams.flatMap((team) => team.players.map((player) => ({ team, player, metrics: playerMetrics(player) })));
}

const profileStatDefinitions = [
  { key: "rating", label: "模型评分", value: ({ player }) => player.rating, format: (value) => value.toFixed(0), better: "desc" },
  { key: "tradeValue", label: "交易价值", value: ({ metrics }) => metrics.tradeValue, format: (value) => value.toFixed(1), better: "desc" },
  { key: "usage", label: "USG 使用率", value: ({ metrics }) => metrics.usage, format: (value) => `${value.toFixed(1)}%`, better: "desc" },
  { key: "trueShooting", label: "TS 真实命中", value: ({ metrics }) => metrics.trueShooting, format: (value) => `${value.toFixed(1)}%`, better: "desc" },
  { key: "assistRate", label: "AST 助攻率", value: ({ metrics }) => metrics.assistRate, format: (value) => `${value.toFixed(1)}%`, better: "desc" },
  { key: "reboundRate", label: "REB 篮板率", value: ({ metrics }) => metrics.reboundRate, format: (value) => `${value.toFixed(1)}%`, better: "desc" },
  { key: "stockRate", label: "STOCK 防守事件", value: ({ metrics }) => metrics.stockRate, format: (value) => value.toFixed(1), better: "desc" },
  { key: "dunk", label: "爆扣/运动能力", value: ({ metrics }) => metrics.dunk, format: (value) => value.toFixed(0), better: "desc" },
  { key: "bpm", label: "BPM 影响力", value: ({ metrics }) => metrics.bpm, format: (value) => `${value >= 0 ? "+" : ""}${value.toFixed(1)}`, better: "desc" },
  { key: "upside", label: "潜力", value: ({ player }) => player.upside, format: (value) => value.toFixed(0), better: "desc" },
  { key: "riskControl", label: "风险控制", value: ({ player }) => player.risk, format: (value) => value.toFixed(0), better: "asc" },
  { key: "salary", label: "年薪", value: ({ player }) => salaryFor(player), format: (value) => currency(value), better: "desc" }
];

const radarStatKeys = ["usage", "trueShooting", "assistRate", "reboundRate", "stockRate", "dunk"];

function statRankFor(record, definition) {
  const value = definition.value(record);
  const sorted = allPlayers()
    .map((item) => ({ id: item.player.id, value: definition.value(item) }))
    .sort((a, b) => definition.better === "asc" ? a.value - b.value : b.value - a.value);
  const rank = sorted.findIndex((item) => item.id === record.player.id) + 1;
  const total = sorted.length || 1;
  const percentile = total === 1 ? 100 : ((total - rank) / (total - 1)) * 100;
  return { value, rank, total, percentile: clamp(percentile, 0, 100) };
}

function profileStats(record) {
  return profileStatDefinitions.map((definition) => ({
    ...definition,
    ...statRankFor(record, definition)
  }));
}

function rankText(stat) {
  const topPercent = Math.max(1, Math.round(100 - stat.percentile));
  return `联盟第 ${stat.rank}/${stat.total} · 前 ${topPercent}%`;
}

function renderRadarChart(stats) {
  const radarStats = radarStatKeys.map((key) => stats.find((stat) => stat.key === key)).filter(Boolean);
  const center = 100;
  const maxRadius = 72;
  const rings = [0.25, 0.5, 0.75, 1];
  const points = radarStats.map((stat, index) => {
    const angle = -Math.PI / 2 + (Math.PI * 2 * index) / radarStats.length;
    const radius = maxRadius * (stat.percentile / 100);
    return `${(center + Math.cos(angle) * radius).toFixed(1)},${(center + Math.sin(angle) * radius).toFixed(1)}`;
  }).join(" ");
  const axisLines = radarStats.map((stat, index) => {
    const angle = -Math.PI / 2 + (Math.PI * 2 * index) / radarStats.length;
    const x = center + Math.cos(angle) * maxRadius;
    const y = center + Math.sin(angle) * maxRadius;
    const labelX = center + Math.cos(angle) * (maxRadius + 20);
    const labelY = center + Math.sin(angle) * (maxRadius + 20);
    return `
      <line x1="${center}" y1="${center}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"></line>
      <text x="${labelX.toFixed(1)}" y="${labelY.toFixed(1)}">${escapeHtml(stat.label.split(" ")[0])}</text>
    `;
  }).join("");
  const ringPolygons = rings.map((ring) => {
    const ringPoints = radarStats.map((_stat, index) => {
      const angle = -Math.PI / 2 + (Math.PI * 2 * index) / radarStats.length;
      const radius = maxRadius * ring;
      return `${(center + Math.cos(angle) * radius).toFixed(1)},${(center + Math.sin(angle) * radius).toFixed(1)}`;
    }).join(" ");
    return `<polygon points="${ringPoints}"></polygon>`;
  }).join("");

  return `
    <figure class="player-radar">
      <svg viewBox="0 0 200 200" role="img" aria-label="球员能力雷达图">
        <g class="radar-grid">${ringPolygons}${axisLines}</g>
        <polygon class="radar-area" points="${points}"></polygon>
        <polyline class="radar-line" points="${points} ${points.split(" ")[0]}"></polyline>
      </svg>
      <figcaption>雷达图按联盟百分位绘制，越靠外代表相对排名越高。</figcaption>
    </figure>
  `;
}

function renderProfileStats(stats) {
  return `
    <section class="player-rank-table">
      ${stats.map((stat) => `
        <article>
          <div>
            <span>${escapeHtml(stat.label)}</span>
            <b>${escapeHtml(stat.format(stat.value))}</b>
          </div>
          <small>${escapeHtml(rankText(stat))}</small>
          <i style="--rank:${stat.percentile.toFixed(1)}%"></i>
        </article>
      `).join("")}
    </section>
  `;
}

function playerArchetype(player, metrics = playerMetrics(player)) {
  if (metrics.usage >= 27 && metrics.assistRate >= 20) return "持球核心";
  if (metrics.usage >= 24) return "主攻手";
  if (metrics.reboundRate >= 16 || player.pos.includes("C")) return "内线支点";
  if (metrics.stockRate >= 3.2) return "防守拼图";
  if (metrics.trueShooting >= 59) return "高效终结点";
  return "轮换资产";
}

function findPlayerById(playerId) {
  for (const team of teams) {
    const player = team.players.find((item) => item.id === playerId);
    if (player) return { team, player };
  }
  return null;
}

function renderPlayerHoverCard(player) {
  const metrics = playerMetrics(player);
  return `
    <div class="player-hover-card" role="tooltip">
      <b>${escapeHtml(playerArchetype(player, metrics))}</b>
      <span>USG ${metrics.usage.toFixed(1)}% · TS ${metrics.trueShooting.toFixed(1)}%</span>
      <span>AST ${metrics.assistRate.toFixed(1)}% · REB ${metrics.reboundRate.toFixed(1)}%</span>
      <span>STOCK ${metrics.stockRate.toFixed(1)} · 爆扣 ${Math.round(metrics.dunk)}</span>
      <span>BPM ${metrics.bpm >= 0 ? "+" : ""}${metrics.bpm.toFixed(1)} · 交易值 ${metrics.tradeValue.toFixed(1)}</span>
      <small>模型估算，等待实时数据接口覆盖。</small>
    </div>
  `;
}

function positionPlayerHover(anchor) {
  if (!playerHoverPortal || !anchor) return;
  const rect = anchor.getBoundingClientRect();
  const portalRect = playerHoverPortal.getBoundingClientRect();
  const gap = 10;
  let left = rect.left;
  let top = rect.top - portalRect.height - gap;
  if (top < 8) top = rect.bottom + gap;
  left = clamp(left, 8, window.innerWidth - portalRect.width - 8);
  top = clamp(top, 8, window.innerHeight - portalRect.height - 8);
  playerHoverPortal.style.left = `${left}px`;
  playerHoverPortal.style.top = `${top}px`;
}

function showPlayerHover(playerId, anchor) {
  const record = findPlayerById(playerId);
  if (!record || !playerHoverPortal) return;
  playerHoverPortal.innerHTML = renderPlayerHoverCard(record.player);
  playerHoverPortal.classList.add("is-visible");
  playerHoverPortal.setAttribute("aria-hidden", "false");
  positionPlayerHover(anchor);
}

function hidePlayerHover() {
  if (!playerHoverPortal) return;
  playerHoverPortal.classList.remove("is-visible");
  playerHoverPortal.setAttribute("aria-hidden", "true");
}

function openPlayerProfile(playerId) {
  const record = findPlayerById(playerId);
  if (!record) return;
  const { team, player } = record;
  const metrics = playerMetrics(player);
  const stats = profileStats({ team, player, metrics });
  playerDialogBody.innerHTML = `
    <div class="player-dialog-head">
      ${renderPlayerPhoto(player)}
      <div>
        <p class="eyebrow">${team.code} · ${escapeHtml(team.englishName)}</p>
        <h2 id="playerDialogTitle">${escapeHtml(displayPlayerName(player))}</h2>
        <span>${escapeHtml(playerArchetype(player, metrics))}</span>
      </div>
      <button type="button" data-action="close-player-dialog">关闭</button>
    </div>
    <section class="player-profile-layout">
      <div class="player-portrait-panel" style="--team-color:${team.color}">
        ${renderPlayerPhoto(player)}
        ${renderRadarChart(stats)}
      </div>
      <div class="player-profile-grid">
        <article>
          <span>基础</span>
          <b>${player.pos} · ${player.age} 岁 · #${escapeHtml(player.number || "-")}</b>
          <small>${escapeHtml(player.height)} · ${escapeHtml(player.weight)} · ${escapeHtml(player.from)}</small>
        </article>
        <article>
          <span>合同</span>
          <b>${currency(salaryFor(player))}</b>
          <small>${salaryLabelFor(player)} · ${player.status.length ? player.status.join(", ") : "常规名单"}</small>
        </article>
        <article>
          <span>交易模型</span>
          <b>${metrics.tradeValue.toFixed(1)}</b>
          <small>评分 ${player.rating} · 潜力 ${player.upside} · 风险 ${player.risk}</small>
        </article>
        <article>
          <span>联盟位置</span>
          <b>${escapeHtml(rankText(stats.find((stat) => stat.key === "tradeValue")))}</b>
          <small>按当前交易模型中的全联盟球员池计算。</small>
        </article>
      </div>
    </section>
    ${renderProfileStats(stats)}
    <p class="player-profile-note">这些高阶数据目前是交易模型估算，用于界面和谈判模拟；接入实时数据后会由后端数据源覆盖。</p>
  `;
  playerDialog.showModal();
}

function hasConfirmedSalary(player) {
  return lookupByName(salaryOverrides, player.name) !== undefined;
}

function salaryFor(player) {
  if (player.status.includes("DP")) return 0;
  const override = lookupByName(salaryOverrides, player.name);
  if (override !== undefined) return override;
  if (player.salaryType === "contract" && player.salary > 0) return player.salary;
  if (player.salary > 0 && player.salary >= 4.5) return player.salary;
  if (player.age <= 22 && player.rating >= 78) return clamp((player.rating - 70) * 1.15, 5.2, 13.8);
  if (player.rating >= 90) return clamp(42 + (player.rating - 90) * 3.8, 42, 61);
  if (player.rating >= 86) return clamp(27 + (player.rating - 86) * 3.2, 27, 41);
  if (player.rating >= 82) return clamp(18 + (player.rating - 82) * 2.3, 18, 29);
  if (player.rating >= 78) return clamp(10 + (player.rating - 78) * 1.8, 10, 17);
  if (player.rating >= 74) return clamp(5.2 + (player.rating - 74) * 1.15, 5.2, 9.8);
  if (player.rating >= 70) return clamp(2.4 + (player.rating - 70) * 0.6, 2.4, 4.9);
  return player.salary > 0 ? clamp(player.salary, 1.2, 3.8) : 0;
}

function salaryLabelFor(player) {
  if (player.status.includes("DP")) return "双向/训练营，不计入交易薪资";
  if (hasConfirmedSalary(player)) return "合同薪资";
  if (player.salaryType === "contract") return "合同薪资";
  return "估算薪资";
}

function estimatedLuxuryTaxFor(payroll) {
  const overTax = Math.max(0, payroll - leagueRules.taxLine);
  let remaining = overTax;
  let tax = 0;
  let bracketStart = 0;
  while (remaining > 0) {
    const slice = Math.min(5, remaining);
    const rate = bracketStart < 5
      ? 1.5
      : bracketStart < 10
        ? 1.75
        : bracketStart < 15
          ? 2.5
          : 3.25 + Math.floor((bracketStart - 15) / 5) * 0.5;
    tax += slice * rate;
    remaining -= slice;
    bracketStart += 5;
  }
  return tax;
}

function totalTeamCostFor(payroll) {
  return payroll + estimatedLuxuryTaxFor(payroll);
}

function differenceText(value, target, label) {
  const diff = value - target;
  if (Math.abs(diff) < 0.05) return `贴近${label}`;
  return diff >= 0 ? `高于${label} ${currency(diff)}` : `低于${label} ${currency(Math.abs(diff))}`;
}

function pickConfidenceText(confidence) {
  if (confidence === "verified") return "已核验";
  if (confidence === "reported") return "报道待官宣";
  return "待核验";
}

function pickValueFor(pick) {
  const yearDiscount = Math.max(0, pick.year - 2027) * (pick.round === 1 ? 1.45 : 0.45);
  const base = pick.round === 1 ? 33 : 8;
  const protectionPenalty = /top|前|保护|swap|互换/i.test(pick.protection || "") ? 3.5 : 0;
  const confidencePenalty = pick.confidence === "unverified" ? 12 : pick.confidence === "reported" ? 3 : 0;
  return clamp(base - yearDiscount - protectionPenalty - confidencePenalty, pick.round === 1 ? 7 : 1.2, pick.round === 1 ? 36 : 9);
}

function normalizeBaselinePick(team, pick) {
  return {
    ...pick,
    owner: team.code,
    originalOwner: pick.source,
    label: `${pick.year} ${pick.source} ${pick.round === 1 ? "首轮" : "次轮"}`,
    protection: "待核验，旧数据占位",
    acquisition: "自动生成占位，尚未接入实时选秀权台账",
    confidence: "unverified",
    sourceUrl: "",
    selectable: false,
    value: pickValueFor({ ...pick, confidence: "unverified", protection: "待核验" })
  };
}

function hydrateDraftPicks() {
  const byOwner = new Map(teams.map((team) => [team.code, team.picks.map((pick) => normalizeBaselinePick(team, pick))]));
  draftPickLedger.forEach((pick) => {
    const ownerTeam = teams.find((team) => team.code === pick.owner);
    if (!ownerTeam) return;
    const normalized = {
      ...pick,
      originalOwner: pick.source,
      selectable: true,
      value: pick.value || pickValueFor(pick)
    };
    const bucket = byOwner.get(pick.owner) || [];
    const duplicateIndex = bucket.findIndex((item) => item.id === normalized.id);
    if (duplicateIndex >= 0) bucket[duplicateIndex] = normalized;
    else bucket.unshift(normalized);
    byOwner.set(pick.owner, bucket);
  });

  teams.forEach((team) => {
    team.picks = (byOwner.get(team.code) || [])
      .sort((a, b) => a.year - b.year || a.round - b.round || a.source.localeCompare(b.source));
  });
}

hydrateDraftPicks();

function teamById(id) {
  return teams.find((team) => team.id === id);
}

function selectedTeams() {
  return state.selectedTeamIds.map(teamById).filter(Boolean);
}

function otherTeamIds(teamId) {
  return state.selectedTeamIds.filter((id) => id !== teamId);
}

function defaultDestination(teamId) {
  return otherTeamIds(teamId)[0] || "";
}

function selectedPlayerRecords() {
  const rows = [];
  selectedTeams().forEach((team) => {
    team.players.forEach((player) => {
      const destination = state.playerRoutes[player.id];
      if (destination) rows.push({ kind: "player", team, player, destination });
    });
  });
  return rows;
}

function selectedPickRecords() {
  const rows = [];
  selectedTeams().forEach((team) => {
    team.picks.forEach((pick) => {
      const destination = state.pickRoutes[pick.id];
      if (destination) rows.push({ kind: "pick", team, pick, destination });
    });
  });
  return rows;
}

function teamFinancials(team, salaryDelta = 0) {
  const basePayroll = team.players.reduce((sum, player) => sum + salaryFor(player), 0);
  const payroll = Math.max(0, basePayroll + salaryDelta);
  const book = teamExceptionBook[team.id] || { exceptions: [], note: "暂无特殊条款录入，按通用交易规则核对。" };
  const tpe = book.exceptions.reduce((max, item) => Math.max(max, item.amount), 0);
  const band = payroll >= leagueRules.secondApron
    ? "第二土豪线以上"
    : payroll >= leagueRules.firstApron
      ? "第一土豪线以上"
      : payroll >= leagueRules.taxLine
        ? "奢侈税线以上"
        : payroll >= leagueRules.salaryCap
          ? "工资帽以上"
          : "工资帽以下";
  return {
    basePayroll,
    payroll,
    luxuryTax: estimatedLuxuryTaxFor(payroll),
    totalCost: totalTeamCostFor(payroll),
    capRoom: Math.max(0, leagueRules.salaryCap - payroll),
    taxRoom: leagueRules.taxLine - payroll,
    firstApronRoom: leagueRules.firstApron - payroll,
    secondApronRoom: leagueRules.secondApron - payroll,
    availableTpe: tpe,
    exceptions: book.exceptions,
    note: book.note,
    band,
    isTaxTeam: payroll >= leagueRules.taxLine,
    isAboveFirstApron: payroll >= leagueRules.firstApron,
    isAboveSecondApron: payroll >= leagueRules.secondApron
  };
}

function teamPackage(teamId) {
  const playerRows = selectedPlayerRecords();
  const pickRows = selectedPickRecords();
  const outgoingPlayers = playerRows.filter((row) => row.team.id === teamId).map((row) => row.player);
  const incomingPlayers = playerRows.filter((row) => row.destination === teamId).map((row) => row.player);
  const outgoingPicks = pickRows.filter((row) => row.team.id === teamId).map((row) => row.pick);
  const incomingPicks = pickRows.filter((row) => row.destination === teamId).map((row) => row.pick);
  const outgoingSalary = outgoingPlayers.reduce((sum, player) => sum + salaryFor(player), 0);
  const incomingSalary = incomingPlayers.reduce((sum, player) => sum + salaryFor(player), 0);
  const salaryDelta = incomingSalary - outgoingSalary;
  const outgoingValue = outgoingPlayers.reduce((sum, player) => sum + player.rating * 1.1 + player.upside * 0.48 - player.risk * 0.35, 0)
    + outgoingPicks.reduce((sum, pick) => sum + pick.value, 0);
  const incomingValue = incomingPlayers.reduce((sum, player) => sum + player.rating * 1.1 + player.upside * 0.48 - player.risk * 0.35, 0)
    + incomingPicks.reduce((sum, pick) => sum + pick.value, 0);
  return { outgoingPlayers, incomingPlayers, outgoingPicks, incomingPicks, outgoingSalary, incomingSalary, salaryDelta, outgoingValue, incomingValue };
}

function matchingLimit(outgoing, profile) {
  if (outgoing <= 0) return Math.max(profile.capRoom, profile.availableTpe);
  if (profile.isAboveFirstApron) return outgoing + 0.25;
  if (profile.isTaxTeam) return outgoing * 1.1 + 0.25;
  if (outgoing <= 7.5) return outgoing * 2 + 0.25;
  if (outgoing <= 29) return outgoing + 7.5;
  return outgoing * 1.25 + 0.25;
}

function ruleCheckFor(team) {
  const pkg = teamPackage(team.id);
  const profile = teamFinancials(team);
  const postProfile = teamFinancials(team, pkg.salaryDelta);
  const limit = matchingLimit(pkg.outgoingSalary, profile);
  const notes = [];

  if (pkg.incomingSalary <= 0) {
    return { ok: true, team, pkg, profile, postProfile, label: "无接收薪资", notes: ["本队没有吃进球员薪资。"] };
  }

  if (profile.isAboveSecondApron && pkg.incomingSalary > pkg.outgoingSalary + 0.25) {
    return { ok: false, team, pkg, profile, postProfile, label: "第二土豪线拦截", notes: ["本队处于第二土豪线风险区，不能吃进更多薪资。"] };
  }

  if (profile.isAboveSecondApron && pkg.outgoingPlayers.length > 1) {
    return { ok: false, team, pkg, profile, postProfile, label: "不可聚合薪资", notes: ["第二土豪线球队不能聚合多名球员薪资完成交易匹配。"] };
  }

  if (pkg.incomingSalary <= limit) {
    notes.push(`可接收上限 ${currency(limit)}，本次接收 ${currency(pkg.incomingSalary)}。`);
    return { ok: true, team, pkg, profile, postProfile, label: "规则通过", notes };
  }

  notes.push(`可接收上限 ${currency(limit)}，仍差 ${currency(pkg.incomingSalary - limit)}。`);
  if (pkg.outgoingPlayers.length && profile.availableTpe) notes.push("交易特例不能与球员送出薪资合并使用。");
  return { ok: false, team, pkg, profile, postProfile, label: "需调整", notes };
}

function allChecks() {
  return selectedTeams().map(ruleCheckFor);
}

function tradeSummary() {
  const checks = allChecks();
  const playerCount = selectedPlayerRecords().length;
  const pickCount = selectedPickRecords().length;
  const values = checks.map((check) => check.pkg.incomingValue - check.pkg.outgoingValue);
  const spread = values.length ? Math.max(...values) - Math.min(...values) : 0;
  const failed = checks.filter((check) => !check.ok).length;
  const totalCostSwing = checks.reduce((sum, check) => sum + Math.abs(check.postProfile.totalCost - check.profile.totalCost), 0);
  const taxSwing = checks.reduce((sum, check) => sum + Math.abs(check.postProfile.luxuryTax - check.profile.luxuryTax), 0);
  const hasTrade = playerCount > 0;
  const rulesOk = hasTrade && failed === 0;
  const financePenalty = Math.min(totalCostSwing * 0.08 + taxSwing * 0.1, 12);
  const score = clamp(82 - spread * 0.33 - failed * 28 - financePenalty + Math.min(playerCount + pickCount, 8) * 1.5, 5, 96);
  return { checks, playerCount, pickCount, spread, taxSwing, totalCostSwing, rulesOk, hasTrade, score };
}

function exceptionsText(profile) {
  if (!profile.exceptions.length) return "暂无可用交易特例";
  return profile.exceptions.map((item) => `${item.name} ${currency(item.amount)}`).join("；");
}

function restrictionsText(profile) {
  if (profile.isAboveSecondApron) return "第二土豪线：不可吃进更多薪资，且模拟中限制聚合多名球员薪资。";
  if (profile.isAboveFirstApron) return "第一土豪线：接收薪资从严匹配，需避免触发硬帽风险。";
  if (profile.isTaxTeam) return "奢侈税线以上：薪资匹配空间收窄，建议保留缓冲。";
  if (profile.capRoom > 0) return `工资帽以下：可用空间约 ${currency(profile.capRoom)}，可优先用空间吸收合同。`;
  return "工资帽以上：按常规薪资匹配规则核对接收上限。";
}

function renderTeamReference(profile) {
  return `
    <details class="team-reference" open>
      <summary>
        <span>交易必要信息</span>
        <b>${escapeHtml(profile.band)}</b>
      </summary>
      <div class="finance-grid">
        <div><span>总薪资</span><b>${currency(profile.payroll)}</b></div>
        <div><span>预计税款</span><b>${currency(profile.luxuryTax)}</b></div>
        <div><span>总开销</span><b>${currency(profile.totalCost)}</b></div>
        <div><span>工资帽</span><b>${escapeHtml(differenceText(profile.payroll, leagueRules.salaryCap, "工资帽"))}</b></div>
        <div><span>奢侈税线</span><b>${escapeHtml(differenceText(profile.payroll, leagueRules.taxLine, "奢侈税线"))}</b></div>
        <div><span>第一土豪线</span><b>${escapeHtml(differenceText(profile.payroll, leagueRules.firstApron, "第一土豪线"))}</b></div>
        <div><span>第二土豪线</span><b>${escapeHtml(differenceText(profile.payroll, leagueRules.secondApron, "第二土豪线"))}</b></div>
        <div><span>交易特例</span><b>${escapeHtml(exceptionsText(profile))}</b></div>
      </div>
      <p>${escapeHtml(restrictionsText(profile))}</p>
      <small>${leagueRules.season} · ${escapeHtml(profile.note)}</small>
    </details>
  `;
}

function renderFinanceSnapshot(summary) {
  if (!summary.checks.length) return "";
  return `
    <section class="console-finance">
      <b>当前财务快照</b>
      <div class="console-finance-grid">
        ${summary.checks.map((check) => `
          <article>
            <header>
              <span>${check.team.code}</span>
              <b>${escapeHtml(check.profile.band)}</b>
            </header>
            <div><span>薪资</span><b>${currency(check.profile.payroll)} → ${currency(check.postProfile.payroll)}</b></div>
            <div><span>税款</span><b>${currency(check.profile.luxuryTax)} → ${currency(check.postProfile.luxuryTax)}</b></div>
            <div><span>工资帽</span><b>${escapeHtml(differenceText(check.profile.payroll, leagueRules.salaryCap, "工资帽"))}</b></div>
            <div><span>奢侈税线</span><b>${escapeHtml(differenceText(check.profile.payroll, leagueRules.taxLine, "奢侈税线"))}</b></div>
            <div><span>第一土豪线</span><b>${escapeHtml(differenceText(check.profile.payroll, leagueRules.firstApron, "第一土豪线"))}</b></div>
            <div><span>第二土豪线</span><b>${escapeHtml(differenceText(check.profile.payroll, leagueRules.secondApron, "第二土豪线"))}</b></div>
            <div><span>交易特例</span><b>${escapeHtml(exceptionsText(check.profile))}</b></div>
            <p>${escapeHtml(restrictionsText(check.profile))}</p>
          </article>
        `).join("")}
      </div>
    </section>
  `;
}

function renderRuleConsole(summary) {
  const currentLines = summary.hasTrade
    ? summary.checks.map((check) => ({
      level: check.ok ? "ok" : "error",
      text: `${check.team.code}：${check.label} · ${check.notes.join(" ")}`
    }))
    : [{ level: "info", text: "选择球员后点击交易，系统会在这里写入核定日志。" }];

  const logEntries = state.validationLogs.length
    ? state.validationLogs.map((entry) => `
      <article class="console-entry ${entry.ok ? "is-ok" : "is-bad"}">
        <header>
          <b>${entry.ok ? "核定通过" : "核定失败"}</b>
          <time>${entry.time}</time>
        </header>
        <ul>
          ${entry.lines.map((line) => `<li class="is-${line.level}">${escapeHtml(line.text)}</li>`).join("")}
        </ul>
      </article>
    `).join("")
    : `<p class="console-empty">还没有核定记录。</p>`;

  if (state.ruleConsoleCollapsed) {
    return `
      <aside class="rule-console is-collapsed">
        <button type="button" data-action="toggle-rule-console">核定日志</button>
      </aside>
    `;
  }

  return `
    <aside class="rule-console">
      <header>
        <div>
          <span>交易核定日志</span>
          <h2>${summary.rulesOk ? "当前方案可交易" : summary.hasTrade ? "等待修正" : "待核定"}</h2>
        </div>
        <button type="button" data-action="toggle-rule-console">最小化</button>
      </header>
      <div class="console-actions">
        <button type="button" data-action="open-report">交易</button>
        <button type="button" data-action="run-llm-eval">AI评价</button>
        <button type="button" data-action="refresh-data">更新数据</button>
        <button type="button" data-action="reset-trade">一键恢复</button>
        <button type="button" data-action="clear-rule-log" ${state.validationLogs.length ? "" : "disabled"}>清空</button>
      </div>
      <section class="console-current">
        <b>当前检查预览</b>
        <ul>
          ${currentLines.map((line) => `<li class="is-${line.level}">${escapeHtml(line.text)}</li>`).join("")}
        </ul>
      </section>
      ${renderFinanceSnapshot(summary)}
      <section class="console-history">
        ${logEntries}
      </section>
    </aside>
  `;
}

function setView(view) {
  state.view = view;
  render();
}

function resetTradeRoutes() {
  state.playerRoutes = {};
  state.pickRoutes = {};
  state.validationLogs = [];
}

function rememberScrollPositions() {
  app.querySelectorAll("[data-scroll-key]").forEach((node) => {
    state.scrollPositions[node.dataset.scrollKey] = node.scrollTop;
  });
}

function restoreScrollPositions() {
  app.querySelectorAll("[data-scroll-key]").forEach((node) => {
    const value = state.scrollPositions[node.dataset.scrollKey];
    if (Number.isFinite(value)) node.scrollTop = value;
  });
}

function rerenderKeepingScroll() {
  rememberScrollPositions();
  render();
}

function resetTradeSelections() {
  rememberScrollPositions();
  state.playerRoutes = {};
  state.pickRoutes = {};
  state.validationLogs = [];
  addConsoleLog(true, [{ level: "info", text: "已一键恢复：清空所有球员、选秀权和核定记录，保留当前参与球队。" }]);
  render();
}

function validationLogLines(summary) {
  if (!summary.hasTrade) {
    return [{ level: "error", text: "没有选择任何球员筹码，交易无法核定。" }];
  }

  const lines = [];
  summary.checks.forEach((check) => {
    const payrollDelta = check.postProfile.payroll - check.profile.payroll;
    const taxDelta = check.postProfile.luxuryTax - check.profile.luxuryTax;
    const costDelta = check.postProfile.totalCost - check.profile.totalCost;
    lines.push({
      level: check.ok ? "ok" : "error",
      text: `${check.team.code}：${check.label}。${check.notes.join(" ")}`
    });
    lines.push({
      level: Math.abs(costDelta) >= 10 || Math.abs(taxDelta) >= 5 ? "warn" : "info",
      text: `${check.team.code} 财务变化：薪资 ${signedCurrency(payrollDelta)}，预计税款 ${signedCurrency(taxDelta)}，总开销 ${signedCurrency(costDelta)}。`
    });
  });

  if (summary.rulesOk) {
    lines.unshift({ level: "ok", text: `核定通过，综合评分 ${Math.round(summary.score)}。` });
  } else {
    const failed = summary.checks.filter((check) => !check.ok).length;
    lines.unshift({ level: "error", text: `核定失败：${failed} 支球队没有通过薪资匹配或限制检查。` });
  }
  return lines;
}

function addValidationLog(summary) {
  const time = new Date().toLocaleTimeString("zh-CN", { hour12: false });
  const lines = validationLogLines(summary);
  state.ruleConsoleCollapsed = false;
  state.validationLogs = [
    { id: Date.now(), time, ok: summary.rulesOk, lines },
    ...state.validationLogs
  ].slice(0, 8);
}

function addConsoleLog(ok, lines) {
  const time = new Date().toLocaleTimeString("zh-CN", { hour12: false });
  state.ruleConsoleCollapsed = false;
  state.validationLogs = [
    { id: Date.now(), time, ok, lines },
    ...state.validationLogs
  ].slice(0, 8);
}

function tradePayloadForModel(summary) {
  return {
    metadata: {
      generatedAt: new Date().toISOString(),
      leagueRules,
      draftDataMeta
    },
    teams: summary.checks.map((check) => ({
      code: check.team.code,
      name: check.team.englishName,
      ruleStatus: check.label,
      ruleNotes: check.notes,
      payrollBefore: check.profile.payroll,
      payrollAfter: check.postProfile.payroll,
      taxBefore: check.profile.luxuryTax,
      taxAfter: check.postProfile.luxuryTax,
      totalCostBefore: check.profile.totalCost,
      totalCostAfter: check.postProfile.totalCost,
      outgoingPlayers: check.pkg.outgoingPlayers.map((player) => ({ name: player.name, salary: salaryFor(player), pos: player.pos, age: player.age })),
      incomingPlayers: check.pkg.incomingPlayers.map((player) => ({ name: player.name, salary: salaryFor(player), pos: player.pos, age: player.age })),
      outgoingPicks: check.pkg.outgoingPicks.map((pick) => ({ label: pick.label, year: pick.year, round: pick.round, source: pick.source, protection: pick.protection, confidence: pick.confidence })),
      incomingPicks: check.pkg.incomingPicks.map((pick) => ({ label: pick.label, year: pick.year, round: pick.round, source: pick.source, protection: pick.protection, confidence: pick.confidence }))
    }))
  };
}

async function runModelEvaluation() {
  const summary = tradeSummary();
  const endpoint = window.TRADE_LLM_ENDPOINT || "";
  if (!endpoint) {
    addConsoleLog(false, [
      { level: "warn", text: "尚未配置大模型评价接口。请在后端提供 /api/evaluate-trade，或设置 window.TRADE_LLM_ENDPOINT 指向 OpenAI-compatible 代理服务。" },
      { level: "info", text: "为保证安全，不建议在浏览器前端直接保存大模型 API Key。" }
    ]);
    render();
    return;
  }

  addConsoleLog(true, [
    { level: summary.rulesOk ? "ok" : "warn", text: summary.rulesOk ? "交易规则预检通过，正在请求 AI 评价。" : "交易规则预检未通过，仍会请求 AI 帮你分析失败原因和调整方案。" },
    { level: "info", text: `正在请求大模型评价当前交易方案：${summary.playerCount} 名球员，${summary.pickCount} 个选秀权。` }
  ]);
  render();

  try {
    const evaluation = await postJsonWithEndpointFallback(endpoint, "/api/evaluate-trade", {
      task: "evaluate_nba_trade",
      payload: tradePayloadForModel(summary)
    });
    const logs = [{ level: "ok", text: "大模型评价完成。" }];
    if (evaluation.fallbackUsed) {
      logs.push({ level: "info", text: `已自动切换到可用后端：${evaluation.endpoint}` });
    }
    logs.push({ level: "info", text: evaluation.result.summary || evaluation.result.message || "后端已返回评价结果，请检查响应字段。" });
    addConsoleLog(true, logs);
  } catch (error) {
    addConsoleLog(false, [
      { level: "error", text: `大模型评价请求失败：${error.message}` },
      { level: "info", text: "请确认 node server.mjs 已启动，并打开终端里显示的地址；如果 4173 被旧服务占用，后端可能会自动切到 4174 或更高端口。" }
    ]);
  }
  render();
}

async function refreshLatestData() {
  const endpoint = window.TRADE_DATA_ENDPOINT || "";
  if (!endpoint) {
    addConsoleLog(false, [
      { level: "warn", text: "尚未配置实时数据接口。请提供 window.TRADE_DATA_ENDPOINT，返回最新 roster、salaryOverrides、draftPickLedger 与 metadata。" },
      { level: "info", text: "推荐由后端定时抓取/校验 Spotrac、RealGM、Pro Sports Transactions 或球队/联盟公告，再输出统一 JSON。" }
    ]);
    render();
    return;
  }

  addConsoleLog(true, [{ level: "info", text: "正在请求最新数据源。" }]);
  render();

  try {
    const response = await fetch(endpoint, { headers: { "Accept": "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const patch = await response.json();
    if (Array.isArray(patch.teams)) {
      teams.splice(0, teams.length, ...patch.teams);
    }
    if (patch.salaryOverrides) {
      Object.assign(salaryOverrides, patch.salaryOverrides);
    }
    if (Array.isArray(patch.draftPickLedger)) {
      draftPickLedger.splice(0, draftPickLedger.length, ...patch.draftPickLedger);
    }
    if (patch.metadata) {
      Object.assign(draftDataMeta, patch.metadata);
    }
    hydrateDraftPicks();
    resetTradeRoutes();
    addConsoleLog(true, [
      { level: "ok", text: "实时数据刷新完成，已重建球队薪资与选秀权台账。" },
      { level: "info", text: `数据时间：${draftDataMeta.updatedAt || "未提供"}` }
    ]);
  } catch (error) {
    addConsoleLog(false, [
      { level: "error", text: `实时数据刷新失败：${error.message}` },
      { level: "info", text: "请检查数据接口、CORS、JSON schema 和后端定时任务。" }
    ]);
  }
  render();
}

function renderShell(title, subtitle, content, actions = "") {
  app.innerHTML = `
    <header class="topbar">
      <button class="ghost-button" type="button" data-action="home">NBA Trade Lab</button>
      <div>
        <p class="eyebrow">${escapeHtml(subtitle)}</p>
        <h1>${escapeHtml(title)}</h1>
      </div>
      <div class="top-actions">${actions}</div>
    </header>
    ${content}
  `;
}

function renderHome() {
  renderShell(
    "NBA 交易预测与模拟网站",
    "首页",
    `
      <section class="home-grid">
        <button class="module-tile" type="button" data-action="module">
          <span class="module-icon">⇄</span>
          <strong>交易模拟</strong>
          <small>策划双队或多方交易，核对规则后生成交易报告。</small>
        </button>
        <button class="module-tile is-muted" type="button" disabled>
          <span class="module-icon">C</span>
          <strong>合同与薪资</strong>
          <small>后续用于查看球队薪资结构、续约压力和空间变化。</small>
        </button>
        <button class="module-tile is-muted" type="button" disabled>
          <span class="module-icon">D</span>
          <strong>选秀资产</strong>
          <small>后续用于追踪首轮、次轮、保护和互换权。</small>
        </button>
      </section>
    `
  );
}

function renderModule() {
  renderShell(
    "交易模拟",
    "功能入口",
    `
      <section class="choice-grid">
        <button class="choice-card" type="button" data-action="rules">
          <span>01</span>
          <strong>规则了解</strong>
          <small>先理解工资帽、薪资匹配、交易特例、土豪线和选秀权限制。</small>
        </button>
        <button class="choice-card" type="button" data-action="select-teams">
          <span>02</span>
          <strong>开始交易</strong>
          <small>先选择参与球队，再进入多方交易策划页面。</small>
        </button>
      </section>
    `,
    `<button class="ghost-button" type="button" data-action="home">返回首页</button>`
  );
}

function currentRuleTopic() {
  return ruleTopics.find((topic) => topic.id === state.ruleTopic) || ruleTopics[0];
}

function renderRuleLineCard(label, amount, note, tone = "") {
  return `
    <article class="rule-line-card ${tone}">
      <span>${escapeHtml(label)}</span>
      <b>${currency(amount)}</b>
      <small>${escapeHtml(note)}</small>
    </article>
  `;
}

function renderMatchingGuide() {
  const samples = [
    { label: "工资帽空间", value: leagueRules.salaryCap, text: "低于此线的球队可优先用空间吸收合同。" },
    { label: "奢侈税线", value: leagueRules.taxLine, text: "高于此线后，薪资匹配余量开始明显收窄。" },
    { label: "第一土豪线", value: leagueRules.firstApron, text: "高薪球队操作工具减少，接收薪资从严核对。" },
    { label: "第二土豪线", value: leagueRules.secondApron, text: "本模拟限制吃进更多薪资与聚合薪资。" }
  ];
  const tiers = [
    { label: "送出 0", formula: "空间或最大交易特例", example: "适合直接吸收小合同" },
    { label: "送出 ≤ 750万", formula: "送出 × 200% + 25万", example: `${currency(matchingLimit(7.5, { capRoom: 0, availableTpe: 0, isTaxTeam: false, isAboveFirstApron: false }))}` },
    { label: "送出 ≤ 2900万", formula: "送出 + 750万", example: `${currency(matchingLimit(20, { capRoom: 0, availableTpe: 0, isTaxTeam: false, isAboveFirstApron: false }))}` },
    { label: "送出 > 2900万", formula: "送出 × 125% + 25万", example: `${currency(matchingLimit(40, { capRoom: 0, availableTpe: 0, isTaxTeam: false, isAboveFirstApron: false }))}` },
    { label: "交税球队", formula: "送出 × 110% + 25万", example: `${currency(matchingLimit(30, { capRoom: 0, availableTpe: 0, isTaxTeam: true, isAboveFirstApron: false }))}` },
    { label: "第一土豪线以上", formula: "送出 + 25万", example: `${currency(matchingLimit(30, { capRoom: 0, availableTpe: 0, isTaxTeam: true, isAboveFirstApron: true }))}` }
  ];

  return `
    <section class="rule-guide-grid" aria-label="工资线与薪资匹配速查">
      <div class="rule-line-grid">
        ${samples.map((item, index) => renderRuleLineCard(item.label, item.value, item.text, index >= 2 ? "is-hot" : "")).join("")}
      </div>
      <div class="matching-table">
        <header>
          <span>模拟器匹配口径</span>
          <b>${escapeHtml(leagueRules.season)}</b>
        </header>
        ${tiers.map((tier) => `
          <article>
            <span>${escapeHtml(tier.label)}</span>
            <b>${escapeHtml(tier.formula)}</b>
            <small>示例上限 ${escapeHtml(tier.example)}</small>
          </article>
        `).join("")}
      </div>
    </section>
  `;
}

function renderTeamRuleRisk() {
  const ranked = teams
    .map((team) => ({ team, profile: teamFinancials(team) }))
    .sort((a, b) => b.profile.payroll - a.profile.payroll)
    .slice(0, 6);

  return `
    <section class="rule-team-strip" aria-label="高薪球队观察">
      <header>
        <span>高薪球队观察</span>
        <b>按当前名单估算总薪资排序</b>
      </header>
      <div>
        ${ranked.map(({ team, profile }) => `
          <article>
            ${renderTeamLogo(team, "team-logo")}
            <div>
              <b>${team.code}</b>
              <small>${escapeHtml(profile.band)}</small>
            </div>
            <span>${currency(profile.payroll)}</span>
          </article>
        `).join("")}
      </div>
    </section>
  `;
}

function renderRulesKnowledge() {
  const topic = currentRuleTopic();
  const tabs = ruleTopics.map((item) => `
    <button class="${item.id === topic.id ? "is-active" : ""}" type="button" data-rule-topic="${item.id}">
      ${escapeHtml(item.label)}
    </button>
  `).join("");

  renderShell(
    "规则了解",
    "交易模拟",
    `
      <section class="rules-layout">
        <nav class="rule-tabs" aria-label="规则主题">${tabs}</nav>
        <article class="rule-hero-panel">
          <div>
            <p class="eyebrow">${escapeHtml(topic.label)}</p>
            <h2>${escapeHtml(topic.title)}</h2>
            <p>${escapeHtml(topic.summary)}</p>
          </div>
          <aside>
            <span>当前参数</span>
            <b>${escapeHtml(leagueRules.season)}</b>
            <small>工资帽 ${currency(leagueRules.salaryCap)} · 税线 ${currency(leagueRules.taxLine)} · 第二土豪线 ${currency(leagueRules.secondApron)}</small>
          </aside>
        </article>
        <section class="rule-detail-grid">
          <article class="rule-checklist">
            <header>
              <span>核对顺序</span>
              <b>${escapeHtml(topic.label)}</b>
            </header>
            <ol>
              ${topic.checkpoints.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
            </ol>
          </article>
          <article class="rule-simulator-note">
            <span>和模拟器如何对应</span>
            <p>${escapeHtml(topic.simulatorHook)}</p>
            <button type="button" data-action="select-teams">进入球队选择</button>
          </article>
        </section>
        ${renderMatchingGuide()}
        ${renderTeamRuleRisk()}
        <section class="rule-source-note">
          <b>说明</b>
          <p>这里是面向本项目交易模拟器的解释层，金额使用项目内 ${escapeHtml(leagueRules.season)} 参数。正式交易应以 NBA/NBPA CBA、球队公告、合同细则和联盟批准为准。</p>
        </section>
      </section>
    `,
    `<button class="ghost-button" type="button" data-action="module">返回</button>`
  );
}

function renderTeamSelect() {
  const cards = teams.map((team) => {
    const active = state.selectedTeamIds.includes(team.id);
    return `
      <button class="team-select-card ${active ? "is-active" : ""}" type="button" data-team-select="${team.id}">
        ${renderTeamLogo(team, "team-logo team-logo-select")}
        <strong>${team.code}</strong>
        <small>${escapeHtml(team.name)} / ${escapeHtml(team.englishName)}</small>
      </button>
    `;
  }).join("");

  renderShell(
    "选择参与球队",
    "开始交易",
    `
      <section class="select-layout">
        <div class="selection-toolbar">
          <span>已选择 ${state.selectedTeamIds.length}/4 支球队，至少选择 2 支。</span>
          <button type="button" data-action="enter-simulator" ${state.selectedTeamIds.length < 2 ? "disabled" : ""}>进入模拟</button>
        </div>
        <div class="team-select-grid">${cards}</div>
      </section>
    `,
    `<button class="ghost-button" type="button" data-action="module">返回</button>`
  );
}

function destinationOptions(teamId, selectedValue) {
  return otherTeamIds(teamId).map((id) => {
    const team = teamById(id);
    return `<option value="${id}" ${selectedValue === id ? "selected" : ""}>${team.code} · ${team.englishName}</option>`;
  }).join("");
}

function renderPlayerRow(team, player) {
  const checked = Boolean(state.playerRoutes[player.id]);
  const disabled = player.status.includes("DP");
  const destination = state.playerRoutes[player.id] || defaultDestination(team.id);
  return `
    <div class="asset-row-mini player-row ${checked ? "is-selected" : ""}">
      <label class="asset-check" aria-label="选择 ${escapeHtml(player.name)}">
        <input type="checkbox" data-player-toggle="${player.id}" data-team="${team.id}" ${checked ? "checked" : ""} ${disabled ? "disabled" : ""}>
      </label>
      <button class="player-mini-card" type="button" data-player-profile="${player.id}">
        ${renderPlayerPhoto(player)}
        <span class="asset-copy">
          <b title="${escapeHtml(player.name)}">${escapeHtml(displayPlayerName(player))}</b>
          <small>${player.pos} · ${currency(salaryFor(player))}</small>
        </span>
      </button>
      <div class="route-control">
        <span>${team.code}</span>
        <b>→</b>
        <select aria-label="${escapeHtml(player.name)} 去向" data-player-destination="${player.id}" ${checked ? "" : "disabled"}>
          ${destinationOptions(team.id, destination)}
        </select>
      </div>
    </div>
  `;
}

function renderPickRow(team, pick) {
  const checked = Boolean(state.pickRoutes[pick.id]);
  const destination = state.pickRoutes[pick.id] || defaultDestination(team.id);
  const disabled = !pick.selectable;
  return `
    <div class="asset-row-mini pick-row ${checked ? "is-selected" : ""} ${disabled ? "is-locked" : ""}">
      <label>
        <input type="checkbox" data-pick-toggle="${pick.id}" data-team="${team.id}" ${checked ? "checked" : ""} ${disabled ? "disabled" : ""}>
        <span class="pick-token">R${pick.round}</span>
        <span class="asset-copy">
          <b>${escapeHtml(pick.label)}</b>
          <small>${pick.year} · ${pick.round === 1 ? "首轮" : "次轮"} · 来源 ${escapeHtml(pick.source)} · ${escapeHtml(pickConfidenceText(pick.confidence))}</small>
          <small>${escapeHtml(pick.protection)} · 价值 ${pick.value.toFixed(1)}</small>
        </span>
      </label>
      <div class="route-control">
        <span>${team.code}</span>
        <b>→</b>
        <select aria-label="${escapeHtml(pick.label)} 去向" data-pick-destination="${pick.id}" ${checked ? "" : "disabled"}>
          ${destinationOptions(team.id, destination)}
        </select>
      </div>
    </div>
  `;
}

function renderPickBoard(team) {
  const verifiedCount = team.picks.filter((pick) => pick.selectable).length;
  const firstCount = team.picks.filter((pick) => pick.round === 1).length;
  const secondCount = team.picks.filter((pick) => pick.round === 2).length;
  const grouped = team.picks.reduce((groups, pick) => {
    const key = String(pick.year);
    groups[key] = groups[key] || [];
    groups[key].push(pick);
    return groups;
  }, {});

  return `
    <details class="pick-board">
      <summary>
        <span>选秀权资产</span>
        <b>${verifiedCount} 个可交易 · ${firstCount} 首轮 · ${secondCount} 次轮</b>
      </summary>
      <div class="pick-board-note">
        ${escapeHtml(draftDataMeta.note)}
      </div>
      <div class="pick-year-groups" data-scroll-key="picks-${team.id}">
        ${Object.entries(grouped).map(([year, picks]) => `
          <section class="pick-year-group">
            <h3>${year}</h3>
            <div class="asset-list">${picks.map((pick) => renderPickRow(team, pick)).join("")}</div>
          </section>
        `).join("")}
      </div>
    </details>
  `;
}

function renderSimulator() {
  const summary = tradeSummary();
  const checks = summary.checks;
  const statusLabel = !summary.hasTrade ? "等待选择筹码" : summary.rulesOk ? "规则通过" : "需要调整";
  const statusClass = summary.rulesOk ? "is-ok" : summary.hasTrade ? "is-bad" : "";
  const teamCards = selectedTeams().map((team) => {
    const check = checks.find((item) => item.team.id === team.id);
    const pkg = check.pkg;
    return `
      <section class="trade-team">
        <header>
          ${renderTeamLogo(team)}
          <div>
            <h2>${team.code}</h2>
            <p>${escapeHtml(team.name)} / ${escapeHtml(team.englishName)}</p>
          </div>
        </header>
        <div class="team-totals">
          <span>送出 <b>${currency(pkg.outgoingSalary)}</b></span>
          <span>接收 <b>${currency(pkg.incomingSalary)}</b></span>
          <span>薪资变化 <b>${signedCurrency(check.postProfile.payroll - check.profile.payroll)}</b></span>
          <span>税款变化 <b>${signedCurrency(check.postProfile.luxuryTax - check.profile.luxuryTax)}</b></span>
        </div>
        <div class="compact-rule ${check.ok ? "is-ok" : "is-bad"}">
          <b>${check.label}</b>
          <small>${check.notes.join(" ")}</small>
        </div>
        <div class="asset-list" data-scroll-key="players-${team.id}">
          ${team.players.map((player) => renderPlayerRow(team, player)).join("")}
        </div>
        ${renderPickBoard(team)}
      </section>
    `;
  }).join("");

  renderShell(
    "交易模拟",
    `${state.selectedTeamIds.length} 方交易策划`,
    `
      <section class="sim-workspace">
        <div class="sim-main">
          <section class="sim-status">
            <article class="${statusClass}">
              <span>客观规则</span>
              <strong>${statusLabel}</strong>
            </article>
            <article>
              <span>参与球队</span>
              <strong>${state.selectedTeamIds.length}</strong>
            </article>
            <article>
              <span>球员筹码</span>
              <strong>${summary.playerCount}</strong>
            </article>
            <article>
              <span>选秀资产</span>
              <strong>${summary.pickCount}</strong>
            </article>
          </section>
          <section class="sim-layout">${teamCards}</section>
        </div>
      </section>
      ${renderRuleConsole(summary)}
    `,
    `
      <button class="ghost-button" type="button" data-action="select-teams">重新选队</button>
      <button class="ghost-button" type="button" data-action="reset-trade">一键恢复</button>
      <button class="primary-button" type="button" data-action="open-report">交易</button>
    `
  );
}

function reportVerdict(summary) {
  if (summary.score >= 82) return "这是一笔结构清楚、谈判动机比较完整的交易。";
  if (summary.score >= 66) return "交易框架可以成立，但仍需要补强一到两个谈判理由。";
  if (summary.score >= 48) return "客观规则通过了，但价值分配和球队方向还不够稳。";
  return "这笔交易更像概念方案，距离真实谈判还有明显距离。";
}

function openReport(summary = tradeSummary()) {
  const checks = summary.checks;
  const valueRows = checks.map((check) => {
    const netValue = check.pkg.incomingValue - check.pkg.outgoingValue;
    const payrollDelta = check.postProfile.payroll - check.profile.payroll;
    const taxDelta = check.postProfile.luxuryTax - check.profile.luxuryTax;
    const costDelta = check.postProfile.totalCost - check.profile.totalCost;
    return `
      <article>
        <b>${check.team.code}</b>
        <span>${netValue >= 0 ? "+" : ""}${netValue.toFixed(1)}</span>
        <small>
          价值净值 ${netValue >= 0 ? "+" : ""}${netValue.toFixed(1)} ·
          薪资 ${signedCurrency(payrollDelta)} ·
          税款 ${signedCurrency(taxDelta)} ·
          总开销 ${signedCurrency(costDelta)}
        </small>
      </article>
    `;
  }).join("");
  const assetLines = selectedPlayerRecords().map((row) => {
    const to = teamById(row.destination);
    return `<li>${row.team.code} 送出 ${escapeHtml(displayPlayerName(row.player))} → ${to.code}</li>`;
  }).join("");
  const pickLines = selectedPickRecords().map((row) => {
    const to = teamById(row.destination);
    return `<li>${row.team.code} 送出 ${escapeHtml(row.pick.label)} → ${to.code}</li>`;
  }).join("");

  reportBody.innerHTML = `
    <div class="report-head">
      <div>
        <p class="eyebrow">交易报告</p>
        <h2 id="reportTitle">综合评分 ${Math.round(summary.score)}</h2>
      </div>
      <button type="button" data-action="close-report">关闭</button>
    </div>
    <p class="report-verdict">${reportVerdict(summary)}</p>
    <div class="report-score-grid">${valueRows}</div>
    <section class="report-section">
      <h3>财务影响</h3>
      <ul>
        ${checks.map((check) => {
          const payrollDelta = check.postProfile.payroll - check.profile.payroll;
          const taxDelta = check.postProfile.luxuryTax - check.profile.luxuryTax;
          const costDelta = check.postProfile.totalCost - check.profile.totalCost;
          return `<li>${check.team.code}：薪资 ${currency(check.profile.payroll)} → ${currency(check.postProfile.payroll)}（${signedCurrency(payrollDelta)}），预计税款 ${currency(check.profile.luxuryTax)} → ${currency(check.postProfile.luxuryTax)}（${signedCurrency(taxDelta)}），总开销 ${currency(check.profile.totalCost)} → ${currency(check.postProfile.totalCost)}（${signedCurrency(costDelta)}）。</li>`;
        }).join("")}
      </ul>
    </section>
    <section class="report-section">
      <h3>资产流向</h3>
      <ul>${assetLines}${pickLines || ""}</ul>
    </section>
    <section class="report-section">
      <h3>谈判提示</h3>
      <ul>
        <li>价值净流入最高的一方，通常需要补出选秀权或年轻球员。</li>
        <li>多方交易最关键的是让每支球队都得到明确方向：争冠、降税、重建或释放球权。</li>
        <li>这里通过的是模拟规则，真实交易仍需核查正式合同、保护条款和联盟批准。</li>
      </ul>
    </section>
  `;
  reportDialog.showModal();
}

function validateAndMaybeOpenReport() {
  rememberScrollPositions();
  const summary = tradeSummary();
  addValidationLog(summary);
  if (summary.rulesOk) {
    openReport(summary);
  }
  render();
}

function bindEvents() {
  app.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.action;
      if (action === "home") setView("home");
      if (action === "module") setView("module");
      if (action === "rules") setView("rules");
      if (action === "select-teams") setView("select");
      if (action === "enter-simulator") {
        resetTradeRoutes();
        setView("simulator");
      }
      if (action === "open-report") validateAndMaybeOpenReport();
      if (action === "toggle-rule-console") {
        state.ruleConsoleCollapsed = !state.ruleConsoleCollapsed;
        render();
      }
      if (action === "clear-rule-log") {
        state.validationLogs = [];
        rerenderKeepingScroll();
      }
      if (action === "run-llm-eval") runModelEvaluation();
      if (action === "refresh-data") refreshLatestData();
      if (action === "reset-trade") resetTradeSelections();
    });
  });

  app.querySelectorAll("[data-team-select]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.teamSelect;
      if (state.selectedTeamIds.includes(id)) {
        state.selectedTeamIds = state.selectedTeamIds.filter((teamId) => teamId !== id);
      } else if (state.selectedTeamIds.length < 4) {
        state.selectedTeamIds.push(id);
      }
      resetTradeRoutes();
      render();
    });
  });

  app.querySelectorAll("[data-rule-topic]").forEach((button) => {
    button.addEventListener("click", () => {
      state.ruleTopic = button.dataset.ruleTopic;
      rerenderKeepingScroll();
    });
  });

  app.querySelectorAll("[data-player-toggle]").forEach((input) => {
    input.addEventListener("change", () => {
      const playerId = input.dataset.playerToggle;
      const teamId = input.dataset.team;
      if (input.checked) state.playerRoutes[playerId] = defaultDestination(teamId);
      else delete state.playerRoutes[playerId];
      rerenderKeepingScroll();
    });
  });

  app.querySelectorAll("[data-pick-toggle]").forEach((input) => {
    input.addEventListener("change", () => {
      const pickId = input.dataset.pickToggle;
      const teamId = input.dataset.team;
      if (input.checked) state.pickRoutes[pickId] = defaultDestination(teamId);
      else delete state.pickRoutes[pickId];
      rerenderKeepingScroll();
    });
  });

  app.querySelectorAll("[data-player-destination]").forEach((select) => {
    select.addEventListener("change", () => {
      state.playerRoutes[select.dataset.playerDestination] = select.value;
      rerenderKeepingScroll();
    });
  });

  app.querySelectorAll("[data-player-profile]").forEach((button) => {
    button.addEventListener("click", () => {
      openPlayerProfile(button.dataset.playerProfile);
    });
    button.addEventListener("mouseenter", () => {
      showPlayerHover(button.dataset.playerProfile, button);
    });
    button.addEventListener("mousemove", () => {
      positionPlayerHover(button);
    });
    button.addEventListener("mouseleave", hidePlayerHover);
    button.addEventListener("focus", () => {
      showPlayerHover(button.dataset.playerProfile, button);
    });
    button.addEventListener("blur", hidePlayerHover);
  });

  app.querySelectorAll("[data-pick-destination]").forEach((select) => {
    select.addEventListener("change", () => {
      state.pickRoutes[select.dataset.pickDestination] = select.value;
      rerenderKeepingScroll();
    });
  });
}

reportDialog.addEventListener("click", (event) => {
  if (event.target === reportDialog) reportDialog.close();
});

reportDialog.addEventListener("click", (event) => {
  const close = event.target.closest("[data-action='close-report']");
  if (close) reportDialog.close();
});

playerDialog.addEventListener("click", (event) => {
  if (event.target === playerDialog) playerDialog.close();
});

playerDialog.addEventListener("click", (event) => {
  const close = event.target.closest("[data-action='close-player-dialog']");
  if (close) playerDialog.close();
});

function render() {
  if (state.view === "home") renderHome();
  if (state.view === "module") renderModule();
  if (state.view === "rules") renderRulesKnowledge();
  if (state.view === "select") renderTeamSelect();
  if (state.view === "simulator") renderSimulator();
  bindEvents();
  restoreScrollPositions();
}

render();
