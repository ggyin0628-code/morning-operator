import { ClipboardList, PlayCircle } from 'lucide-react';

interface Props { onStart: () => void; }

const steps = [
  ['載入範例工單', '#data-authorization'], ['執行異常分析', '#data-authorization'],
  ['查看優先處理事項', '#priorities'], ['產生每日報告', '#report-actions'],
  ['查看操作護欄', '#approval-boundaries'], ['評估導入方案', '#plans'],
] as const;

export function TeacherAcceptance({ onStart }: Props) {
  return <section className="panel acceptance-panel" id="quick-experience"><div className="acceptance-copy"><span className="section-kicker">QUICK EXPERIENCE</span><h2><ClipboardList size={24} />快速體驗</h2><p>載入範例工單，依序體驗異常分析、優先處理清單、每日報告及操作護欄。範例資料不包含真實公司、客戶或員工資訊。</p><button className="primary" onClick={onStart}><PlayCircle size={17} />載入範例資料開始體驗</button></div><ol>{steps.map(([label, href], index) => <li key={label}><a href={href}><span>{index + 1}</span>{label}</a></li>)}</ol></section>;
}
