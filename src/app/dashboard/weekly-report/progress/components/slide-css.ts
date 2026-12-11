/**
 * @file src/app/dashboard/weekly-report/progress/components/slide-css.ts
 * @description
 * 고객 진행보고 슬라이드 미리보기 스타일 (고객 브랜드 양식, 시안 v8 과 같은 값).
 *
 * 초보자 가이드:
 * 1. 슬라이드는 PPTX 와 같은 1280×720 기준이다 (화면 폭에 맞춰 zoom 으로 줄인다)
 * 2. 고객 브랜드 색(검정 헤더 · 회색 격자 · 보고 주차 #E4ECFF · 빨간 세로선)은 다크모드에서도 그대로 둔다 (인쇄물 미리보기라서)
 * 3. .prs 아래로만 적용해 다른 화면에 새지 않는다
 */

export const SLIDE_CSS = `
.prs{font-family:Pretendard,"Pretendard Variable","Malgun Gothic",sans-serif;color:#000}
.prs .slide{position:relative;width:1280px;min-height:720px;background:#fff;margin:0 auto 16px;box-shadow:0 2px 8px rgba(0,0,0,.25);padding:92px 40px 56px;box-sizing:border-box}
.prs .tt{position:absolute;left:40px;top:26px;font-size:32px;font-weight:700;display:flex;align-items:center;gap:12px}
.prs .tt .bar{width:3px;height:32px;background:#E00000}
.prs .wkno{position:absolute;right:40px;top:40px;font-size:13px;font-weight:700;color:#333}
.prs .sub{font-size:16px;font-weight:700;border-bottom:1px solid #000;padding-bottom:4px;margin-bottom:8px;display:flex;gap:8px;align-items:center}
.prs .sub small{font-weight:400;font-size:11px;color:#333}
.prs .cross{font-weight:800;font-size:18px;line-height:1}
.prs .logo{position:absolute;left:40px;bottom:16px;height:18px}
.prs .pg{position:absolute;left:0;right:0;bottom:18px;text-align:center;font-size:12px;color:#333}
.prs .row2{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:16px}
.prs table.bt{width:100%;border-collapse:collapse;font-size:12px}
.prs table.bt th{background:#000;color:#fff;font-weight:700;padding:5px 6px;border:1px solid #BFBFBF}
.prs table.bt td{padding:4px 6px;border:1px solid #BFBFBF;text-align:center;background:#fff}
.prs table.bt td.l{text-align:left}
.prs table.bt th.cur{box-shadow:inset 0 -3px 0 #7E84FF}
.prs table.bt td.cur{background:#E4ECFF;font-weight:700}
.prs table.bt tr.tot td{background:#F2F2F2;font-weight:700}
.prs table.bt tr.rec td{background:#E4ECFF;font-weight:700}
.prs .v-ok{color:#55B669;font-weight:700}.prs .v-warn{color:#ED7D31;font-weight:700}.prs .v-err{color:#FF0000;font-weight:700}
.prs .red{color:#FF0000;font-weight:700}
.prs .miss{color:#9CA3AF;background:none;border:1px dashed #9CA3AF;padding:0 6px;cursor:pointer;font:inherit}
.prs .miss:hover{color:#E00000;border-color:#E00000}
.prs .src{cursor:help}
.prs .gt{position:relative;font-size:11px}
.prs .ghead,.prs .grow{display:grid;grid-template-columns:190px 820px 180px;align-items:center}
.prs .glab{padding-left:4px;white-space:nowrap;overflow:hidden;font-size:12px}
.prs .garea{position:relative;height:100%}
.prs .gcols{display:grid;grid-template-columns:repeat(3,60px);text-align:center;font-size:12px}
.prs .ghead .gcols{font-weight:700;background:#000;color:#fff;height:100%;align-items:center}
.prs .gm{position:absolute;top:0;bottom:0;background:#000;color:#fff;font-weight:700;text-align:center;border-right:1px solid #fff;line-height:18px;overflow:hidden}
.prs .gwk{position:absolute;top:0;bottom:0;text-align:center;border-right:1px solid #BFBFBF;border-bottom:1px solid #BFBFBF;color:#333;line-height:16px;font-size:10px}
.prs .gwk.cur,.prs .gcell.cur{background:#E4ECFF;font-weight:700;color:#000}
.prs .grow{border-bottom:1px solid #D9D9D9}
.prs .grow.tot{background:#F2F2F2;font-weight:700}
.prs .gcell{position:absolute;top:0;bottom:0;border-right:1px solid #EDEDED}
.prs .gplan{position:absolute;top:4px;bottom:4px;background:rgba(0,112,192,.22);border:1px solid #0070C0;box-sizing:border-box}
.prs .grow.spr .gplan{border:2px solid #FF0000;background:rgba(255,0,0,.08)}
.prs .gact{position:absolute;top:8px;bottom:8px;background:#FF0000}
.prs .gdd{position:absolute;top:3px;font-weight:700;color:#FF0000;font-size:11px;white-space:nowrap}
.prs .gph{position:absolute;height:12px;color:#fff;font-weight:700;padding-left:6px;line-height:12px;font-size:10px;overflow:hidden;white-space:nowrap;border-right:2px solid #fff;box-sizing:border-box}
.prs .gph.l0{top:2px;background:#404040}.prs .gph.l1{top:16px;background:#7F7F7F}
.prs .gph.gst{padding-left:4px}.prs .gph.gst.l0{background:#C00000}.prs .gph.gst.l1{background:#7F0000}
.prs .gms{position:absolute;top:4px;width:9px;height:9px;background:#000;transform:translateX(-50%) rotate(45deg)}
.prs .gmsl{position:absolute;top:15px;font-size:10px;line-height:12px;white-space:nowrap;transform:translateX(-50%)}
.prs .gtoday{position:absolute;top:34px;bottom:0;width:2px;background:#FF0000;pointer-events:none}
.prs .gtoday b{position:absolute;bottom:-14px;left:-24px;font-size:10px;color:#FF0000;white-space:nowrap;background:#fff}
.prs .glgd{display:flex;gap:16px;font-size:10px;color:#333;margin-top:18px;padding-left:190px}
.prs .glgd i{display:inline-block;width:14px;height:10px;margin-right:4px;vertical-align:middle}
.prs .iss{margin-bottom:12px}
.prs .ihd{display:flex;gap:14px;align-items:center;font-size:14px;margin-bottom:4px}
.prs .ihd span{font-size:12px;color:#333}
.prs .atag{font-size:11px;font-weight:700;border:1px solid #000;padding:1px 6px}
.prs .imp{font-size:13px;margin-bottom:6px}
.prs .note2{font-size:12px;margin-top:4px}
.prs .empty{font-size:13px;color:#555;padding:12px 0}
`;
