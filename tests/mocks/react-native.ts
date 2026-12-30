// Vitest(노드 환경)에서 react-native 를 목업합니다. Flow 문법 파일 로드를 피합니다.
export const Platform = { OS: 'ios', select: (o: Record<string, unknown>) => o.ios ?? o.default };
export default {};
