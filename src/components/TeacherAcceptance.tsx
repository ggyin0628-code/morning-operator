import { ClipboardList, PlayCircle } from 'lucide-react';

interface Props { onStart: () => void; }

const steps = [
  ['載入 20 筆以上 Demo 工單', '#data-authorization'], ['確認正常、逾期、缺料、未成套與高負荷案例', '#orders'],
  ['完成資料授權', '#data-authorization'], ['執行分析', '#data-authorization'], ['查看今日優先處理清單', '#priorities'],
  ['產生每日報告', '#report-actions'], ['下載每日報告', '#report-actions'], ['查看核准限制', '#approval-boundaries'],
  ['查看開源授權', '#open-source'], ['查看商業方案', '#plans'],
] as const;

export function TeacherAcceptance({ onStart }: Props) {
  return <section className="panel acceptance-panel" id="teacher-acceptance"><div className="acceptance-copy"><span className="section-kicker">TEACHER ACCEPTANCE</span><h2><ClipboardList size={24} />老師驗收入口</h2><p>依序完成資料、授權、分析、報告、核准、授權來源與商業方案驗收。全程使用虛構 Demo 資料，不連接正式系統。</p><button className="primary" onClick={onStart}><PlayCircle size={17} />開始老師驗收並載入 24 筆 Demo</button></div><ol>{steps.map(([label, href], index) => <li key={label}><a href={href}><span>{index + 1}</span>{label}</a></li>)}</ol></section>;
}
