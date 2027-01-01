/**
 * 대상 지역 선택
 * - 시·도 → 시·군·구 → 읍·면·동 순서로 선택합니다.
 * - 읍·면·동은 여러 곳을 선택할 수 있고, 구 전체와 전국 전체는 각각 하나의 범위로 선택합니다.
 * - 전국 전체는 단독 선택이며, 구 전체가 선택된 동안에는 그 구의 개별 동을 고를 수 없습니다.
 * - 검색은 현재 선택한 시·도와 시·군·구 범위 안에서 읍·면·동 목록을 좁히는 용도입니다.
 * - '매장 위치'(주소·지도)와 분리합니다.
 * - 전국 데이터: 행정안전부 행정표준코드관리시스템(code.go.kr) 법정동코드 전체자료(존재 행만) 기준
 *   17개 시·도와 모든 시·군·구, 읍·면·동/리 말단을 포함합니다. (regionData.ts)
 */

import { REGION_TREE_DATA } from './regionData';

export const NATIONWIDE = '전국';
export const NATIONWIDE_LABEL = '전국 전체';

export interface RegionNode {
  name: string;
  code?: string;
  children?: RegionNode[];
}

export const REGION_TREE: RegionNode[] = REGION_TREE_DATA;

/** '전국'은 단독 선택 — 다른 지역과 함께 선택할 수 없음 */
export function toggleRegion(selected: string[], region: string): string[] {
  if (region === NATIONWIDE) {
    return selected.includes(NATIONWIDE) ? [] : [NATIONWIDE];
  }
  const withoutNationwide = selected.filter((r) => r !== NATIONWIDE);
  return withoutNationwide.includes(region)
    ? withoutNationwide.filter((r) => r !== region)
    : [...withoutNationwide, region];
}

/** 구 전체 선택값: '서울특별시 강남구 전체' */
export function districtWholeLabel(sido: string, gu: string): string {
  return `${sido} ${gu} 전체`;
}

export function isDistrictWhole(region: string): boolean {
  return region.endsWith(' 전체') && region !== NATIONWIDE_LABEL;
}

/** 구 전체는 그 구의 개별 동 선택을 대체하고, 구 전체가 있으면 개별 동을 고를 수 없음 */
export function toggleDistrictWhole(selected: string[], sido: string, gu: string): string[] {
  const whole = districtWholeLabel(sido, gu);
  const prefix = `${sido} ${gu}`;
  const withoutNationwide = selected.filter((r) => r !== NATIONWIDE);
  if (withoutNationwide.includes(whole)) {
    return withoutNationwide.filter((r) => r !== whole);
  }
  return [...withoutNationwide.filter((r) => !(r === prefix || r.startsWith(`${prefix} `))), whole];
}

export function districtWholeSelected(selected: string[], sido: string, gu: string): boolean {
  return selected.includes(districtWholeLabel(sido, gu));
}

let cachedLeaves: string[] | null = null;
let cachedDistrictPaths = new Map<string, string[]>();

/** 읍·면·동 말단 지역만 평탄화합니다. */
export function flattenLeafRegions(tree: RegionNode[] = REGION_TREE): string[] {
  if (tree === REGION_TREE && cachedLeaves) return cachedLeaves;
  const out: string[] = [];
  const walk = (nodes: RegionNode[], prefix: string) => {
    for (const n of nodes) {
      const path = prefix ? `${prefix} ${n.name}` : n.name;
      if (!n.children || n.children.length === 0) out.push(path);
      else walk(n.children, path);
    }
  };
  walk(tree, '');
  if (tree === REGION_TREE) cachedLeaves = out;
  return out;
}

/** 현재 시·도·구 범위에서 읍·면·동 이름을 검색합니다. */
export function searchDongs(query: string, sido: string, gu: string, tree: RegionNode[] = REGION_TREE): string[] {
  const q = query.trim();
  const prefix = `${sido} ${gu}`;
  const dongs = flattenLeafRegions(tree).filter((r) => r.startsWith(`${prefix} `));
  if (!q) return dongs;
  return dongs.filter((r) => r.includes(q));
}

/**
 * 시·도 아래의 시·군·구 경로 목록입니다.
 * 서울 강남구처럼 한 단계인 경우 '강남구', 경기도 수원시 영통구처럼 두 단계인 경우 '수원시 영통구'를 반환합니다.
 */
export function districtPathsFor(sido: string, tree: RegionNode[] = REGION_TREE): string[] {
  if (tree === REGION_TREE && cachedDistrictPaths.has(sido)) return cachedDistrictPaths.get(sido) as string[];
  const sidoNode = tree.find((s) => s.name === sido);
  if (!sidoNode?.children) return [];
  const out: string[] = [];
  const visit = (node: RegionNode, path: string) => {
    const kids = node.children ?? [];
    if (kids.length === 0) return;
    const hasDistrictKids = kids.some((k) => k.children && k.children.length > 0);
    if (!hasDistrictKids) {
      out.push(path);
      return;
    }
    for (const k of kids) {
      if (k.children && k.children.length > 0) visit(k, `${path} ${k.name}`);
    }
  };
  for (const child of sidoNode.children) visit(child, child.name);
  if (tree === REGION_TREE) cachedDistrictPaths.set(sido, out);
  return out;
}

/** 선택 칩 표시: 전국은 '전국 전체', 나머지는 저장값 그대로 */
export function regionChipLabel(region: string): string {
  return region === NATIONWIDE ? NATIONWIDE_LABEL : region;
}

/** 대상 지역 버튼 요약: 앞의 두 곳까지만 보여주고 나머지는 '외 N곳' */
export function regionSummary(regions: string[]): string {
  if (regions.length === 0) return '시·도·구·동 선택';
  const labels = regions.map(regionChipLabel);
  if (labels.length <= 2) return labels.join(', ');
  return `${labels[0]}, ${labels[1]} 외 ${labels.length - 2}곳`;
}

export function selectAll(regions: string[]): string[] {
  return [...regions];
}

export function removeRegion(selected: string[], region: string): string[] {
  return selected.filter((r) => r !== region);
}

export function searchRegions(query: string, flat: string[] = flattenRegions()): string[] {
  const q = query.trim();
  if (!q) return flat;
  return flat.filter((r) => r.includes(q));
}

export function flattenRegions(tree: RegionNode[] = REGION_TREE): string[] {
  const out: string[] = [];
  const walk = (nodes: RegionNode[], prefix: string) => {
    for (const n of nodes) {
      const path = prefix ? `${prefix} ${n.name}` : n.name;
      out.push(path);
      if (n.children) walk(n.children, path);
    }
  };
  walk(tree, '');
  return out;
}

/* ===== 기본 선택: 현재 매장 주소 기준 ===== */

const SIDO_ALIASES: Record<string, string> = {
  서울: '서울특별시',
  부산: '부산광역시',
  대구: '대구광역시',
  인천: '인천광역시',
  광주: '광주광역시',
  대전: '대전광역시',
  울산: '울산광역시',
  세종: '세종특별자치시',
  경기: '경기도',
  강원: '강원특별자치도',
  강원도: '강원특별자치도',
  충북: '충청북도',
  충남: '충청남도',
  전북: '전북특별자치도',
  전라북도: '전북특별자치도',
  전남: '전라남도',
  경북: '경상북도',
  경남: '경상남도',
  제주: '제주특별자치도',
  제주도: '제주특별자치도',
};

function normalizeSido(token: string): string | null {
  if (REGION_TREE.some((s) => s.name === token)) return token;
  return SIDO_ALIASES[token] ?? null;
}

/** '역삼1동'(행정동 표기)을 법정동 '역삼동' 후보로 바꿔 봅니다. */
function dongVariants(token: string): string[] {
  const out = [token];
  const stripped = token.replace(/(\d+)(동|가)$/, '$2');
  if (stripped !== token) out.push(stripped);
  return out;
}

export interface DefaultRegion {
  sido: string;
  gu: string;
  leaf: string | null;
  full: string;
}

/**
 * 주소 문자열(도로명 주소·등록 지역 등)에서 시·도 → 시·군·구 → 읍·면·동을 찾습니다.
 * 찾지 못하면 null을 반환합니다. 읍·면·동을 찾지 못해도 시·군·구까지는 반환할 수 있습니다.
 */
export function resolveRegionFromText(text: string | null | undefined): DefaultRegion | null {
  const raw = (text ?? '').trim();
  if (!raw) return null;
  const tokens = raw.split(/\s+/).filter(Boolean);
  let sido: string | null = null;
  let sidoIdx = -1;
  for (let i = 0; i < tokens.length; i += 1) {
    const found = normalizeSido(tokens[i]);
    if (found) {
      sido = found;
      sidoIdx = i;
      break;
    }
  }
  if (!sido) return null;
  const rest = tokens.slice(sidoIdx + 1);
  const districts = districtPathsFor(sido);
  // 가장 긴 시·군·구 경로부터 맞춥니다. (예: 수원시 영통구)
  let gu: string | null = null;
  let guTokenCount = 0;
  for (const path of districts) {
    const parts = path.split(' ');
    if (parts.length <= rest.length && parts.every((p, idx) => rest[idx] === p)) {
      if (parts.length > guTokenCount) {
        gu = path;
        guTokenCount = parts.length;
      }
    }
  }
  if (!gu) {
    const first = districts[0] ?? '';
    return { sido, gu: first, leaf: null, full: first ? `${sido} ${first}` : sido };
  }
  const afterGu = rest.slice(guTokenCount);
  const prefix = `${sido} ${gu}`;
  const leaves = flattenLeafRegions().filter((r) => r.startsWith(`${prefix} `));
  // 남은 토큰을 길게 이어 붙이며 말단을 맞춥니다. (예: 통진읍 도사리)
  for (let take = Math.min(3, afterGu.length); take >= 1; take -= 1) {
    const candidate = afterGu.slice(0, take).join(' ');
    const hit = leaves.find((r) => r === `${prefix} ${candidate}`);
    if (hit) return { sido, gu, leaf: hit, full: hit };
    for (const variant of dongVariants(candidate)) {
      const vhit = leaves.find((r) => r === `${prefix} ${variant}`);
      if (vhit) return { sido, gu, leaf: vhit, full: vhit };
    }
  }
  // 도로명 주소처럼 읍·면·동이 없는 경우 시·군·구까지만 기본값으로 씁니다.
  return { sido, gu, leaf: null, full: prefix };
}

export interface StoreAddressLike {
  roadAddress?: string | null;
  region?: string | null;
  administrativeDistrict?: string | null;
  province?: string | null;
  district?: string | null;
}

/**
 * 현재 선택된 매장의 프로필 주소에서 모달 기본 선택 지역을 구합니다.
 * 우선순위: 등록 지역(region) → 시·도+시·군·구+행정동 조합 → 도로명 주소.
 * 행정동만 있는 경우 전국 말단에서 유일하게 일치할 때만 사용합니다.
 */
export function resolveDefaultRegion(profile: StoreAddressLike | null | undefined): DefaultRegion | null {
  if (!profile) return null;
  const fromRegion = resolveRegionFromText(profile.region);
  if (fromRegion?.leaf) return fromRegion;
  const combo = [profile.province, profile.district, profile.administrativeDistrict]
    .filter(Boolean)
    .join(' ')
    .trim();
  if (combo) {
    const fromCombo = resolveRegionFromText(combo);
    if (fromCombo?.leaf) return fromCombo;
    if (fromCombo && !fromRegion) {
      // 시·군·구까지만 잡힌 경우도 기본 위치로는 유효합니다.
      const fromRoad = resolveRegionFromText(profile.roadAddress);
      if (fromRoad?.leaf) return fromRoad;
      return fromCombo;
    }
  }
  const admin = (profile.administrativeDistrict ?? '').trim();
  if (admin) {
    const leaves = flattenLeafRegions();
    const matches = leaves.filter((r) => r.endsWith(` ${admin}`));
    if (matches.length === 1) {
      const parsed = resolveRegionFromText(matches[0]);
      if (parsed) return parsed;
    }
    for (const variant of dongVariants(admin)) {
      const vmatches = leaves.filter((r) => r.endsWith(` ${variant}`));
      if (vmatches.length === 1) {
        const parsed = resolveRegionFromText(vmatches[0]);
        if (parsed) return parsed;
      }
    }
  }
  const fromRoad = resolveRegionFromText(profile.roadAddress);
  if (fromRoad) return fromRoad;
  return fromRegion;
}

/** 이미 선택한 지역 문자열에서 모달을 열 때의 시·도·시·군·구를 구합니다. */
export function resolveRegionFromSelection(selected: string[]): DefaultRegion | null {
  for (const region of selected) {
    if (region === NATIONWIDE || region === NATIONWIDE_LABEL) continue;
    const withoutWhole = region.endsWith(' 전체') ? region.slice(0, -3).trim() : region;
    const parsed = resolveRegionFromText(withoutWhole);
    if (parsed) return parsed;
  }
  return null;
}

/** 말단 지역의 표시 이름(시·도·시·군·구를 제외한 읍·면·동 부분) */
export function leafLabel(fullPath: string, sido: string, gu: string): string {
  const prefix = `${sido} ${gu} `;
  return fullPath.startsWith(prefix) ? fullPath.slice(prefix.length) : fullPath;
}

/** 시·군·구 표기를 공식 경로('수원시 영통구' 등)로 맞춥니다. 찾지 못하면 입력값을 그대로 둡니다. */
export function normalizeDistrictPath(sido: string, district: string): string {
  const d = (district ?? '').trim();
  if (!d) return '';
  const paths = districtPathsFor(sido);
  if (paths.includes(d)) return d;
  const byLast = paths.filter((p) => p.split(' ').pop() === d);
  return byLast.length === 1 ? byLast[0] : d;
}

/**
 * 공식 행정동 코드 대조: 시·도 → 시·군·구 → 읍·면·동에 해당하는 10자리 코드를 찾습니다.
 * 행정동 표기('역삼1동')는 법정동 이름('역삼동') 후보도 함께 봅니다. 없으면 undefined입니다.
 */
export function findRegionCode(
  sido: string | null | undefined,
  district: string | null | undefined,
  leaf: string | null | undefined,
): string | undefined {
  const s = (sido ?? '').trim();
  const l = (leaf ?? '').trim();
  if (!s || !l) return undefined;
  const sidoNode = REGION_TREE.find((n) => n.name === s) ?? REGION_TREE.find((n) => normalizeSido(s) === n.name);
  if (!sidoNode) return undefined;
  const descend = (start: RegionNode[], tokens: string[]): RegionNode | undefined => {
    let level = start;
    let cur: RegionNode | undefined;
    for (const tok of tokens) {
      cur = level.find((n) => n.name === tok);
      if (!cur) return undefined;
      level = cur.children ?? [];
    }
    return cur;
  };
  let level = sidoNode.children ?? [];
  const districtPath = normalizeDistrictPath(s, district ?? '');
  if (districtPath) {
    const dNode = descend(level, districtPath.split(/\s+/).filter(Boolean));
    if (!dNode) return undefined;
    level = dNode.children ?? [];
  }
  const leafTokens = l.split(/\s+/).filter(Boolean);
  let node = descend(level, leafTokens);
  if (!node && leafTokens.length > 0) {
    const last = leafTokens[leafTokens.length - 1];
    for (const variant of dongVariants(last)) {
      if (variant === last) continue;
      node = descend(level, [...leafTokens.slice(0, -1), variant]);
      if (node) break;
    }
  }
  const code = node?.code?.trim();
  return code && /^[0-9]{10}$/.test(code) ? code : undefined;
}

let cachedCodes: Set<string> | null = null;

/** 코드가 공식 행정구역 데이터에 실제로 존재하는지 확인합니다. */
export function hasOfficialRegionCode(code: string | null | undefined): boolean {
  const c = (code ?? '').trim();
  if (!/^[0-9]{10}$/.test(c)) return false;
  if (!cachedCodes) {
    cachedCodes = new Set<string>();
    const walk = (nodes: RegionNode[]) => {
      for (const n of nodes) {
        if (n.code) cachedCodes?.add(n.code);
        if (n.children) walk(n.children);
      }
    };
    walk(REGION_TREE);
  }
  return cachedCodes.has(c);
}

function nodeForRegionPath(path: string): RegionNode | undefined {
  let siblings = REGION_TREE;
  let current: RegionNode | undefined;
  for (const token of path.trim().split(/\s+/).filter(Boolean)) {
    current = siblings.find((node) => node.name === token);
    if (!current) return undefined;
    siblings = current.children ?? [];
  }
  return current;
}

/** 선택된 전국·구 전체·말단 지역을 API 계약의 중복 없는 10자리 코드 배열로 변환합니다. */
export function regionCodesForSelection(selected: string[]): string[] {
  if (!Array.isArray(selected) || selected.length === 0) {
    throw new TypeError('대상 지역을 한 곳 이상 선택해 주세요.');
  }
  if (selected.includes(NATIONWIDE) && selected.length !== 1) {
    throw new TypeError('전국 전체와 다른 지역은 함께 선택할 수 없습니다.');
  }

  const coverageCodes = (node: RegionNode, parentPath = ''): { label: string; code?: string }[] => {
    const path = parentPath ? `${parentPath} ${node.name}` : node.name;
    const children = node.children ?? [];
    if (children.length === 0) return [{ label: path, code: node.code }];
    return children.flatMap((child) => coverageCodes(child, path));
  };
  if (selected.includes(NATIONWIDE)) {
    const missingCoverage = REGION_TREE.filter((node) => {
      const codes = coverageCodes(node);
      return codes.length === 0 || codes.some(({ code }) => !code || !hasOfficialRegionCode(code));
    });
    if (missingCoverage.length > 0) {
      throw new TypeError(`전국 범위를 공식 코드로 온전히 만들 수 없습니다: ${missingCoverage.map((node) => node.name).join(', ')}`);
    }
  }
  const paths = selected.includes(NATIONWIDE)
    ? REGION_TREE.flatMap((node) => coverageCodes(node))
    : selected.flatMap((region) => {
        const path = isDistrictWhole(region) ? region.slice(0, -3).trim() : region;
        const node = nodeForRegionPath(path);
        if (!node) return [{ label: region, code: undefined }];
        const tokens = path.split(/\s+/).filter(Boolean);
        return coverageCodes(node, tokens.slice(0, -1).join(' '));
      });

  const codes = paths.map(({ label, code }) => {
    if (!code || !hasOfficialRegionCode(code)) {
      throw new TypeError(`공식 지역 코드를 확인할 수 없습니다: ${label}`);
    }
    return code;
  });
  const uniqueCodes = [...new Set(codes)].sort();
  if (uniqueCodes.length > 4000) {
    throw new TypeError('선택한 지역 코드가 허용 범위 4,000개를 초과합니다.');
  }
  return uniqueCodes;
}
