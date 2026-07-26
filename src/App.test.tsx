import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from './App';

describe('CNC 早安廠長公開首頁', () => {
  it('呈現公開產品定位且不包含內部作業用語', () => {
    const { container } = render(<App />);
    expect(screen.getByRole('heading', { name: /早安，廠長/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '快速體驗' })).toBeInTheDocument();
    expect(screen.getByText('尚未載入資料')).toBeInTheDocument();
    expect(screen.getByText(/不連接 MES、SAP、金流、Email 或 LINE/)).toBeInTheDocument();
    for (const forbidden of ['老師', '作業', '批改', '第二輪', '送出 Demo 評估']) {
      expect(container.textContent).not.toContain(forbidden);
    }
  });

  it('範例模式可直接分析且不建立正式授權紀錄', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '載入範例資料開始體驗' }));
    expect(screen.getByRole('status')).toHaveTextContent('24 筆範例工單已載入，可開始分析。');
    expect(screen.getAllByText('範例資料免正式授權').length).toBeGreaterThan(0);
    expect(screen.getByText('授權時間').parentElement).toHaveTextContent('—');
    fireEvent.click(screen.getByRole('button', { name: /執行生產異常分析/ }));
    expect(screen.getByRole('status')).toHaveTextContent('分析完成：24 筆有效工單');
    expect(screen.getByText('今日分析已完成')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /下載每日報告/ })).toBeEnabled();
  });

  it('上傳模式未完成四項授權時不能分析', async () => {
    render(<App />);
    const csv = [
      '工單號碼,品號,品名,訂單數量,已完成數量,預計開始日,預計完成日,目前製程,下一製程,缺料狀態,成套狀態,機台編號,庫存金額,客戶交期',
      'MO-UPLOAD-01,P-001,測試治具,10,4,2026-07-19,2026-07-25,車削,研磨,正常,已成套,MC-01,2000,2026-07-27',
    ].join('\n');
    const file = { name: '工單.csv', size: new TextEncoder().encode(csv).byteLength, type: 'text/csv', text: async () => csv } as File;
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('檔案已完成預覽，完成資料授權後即可分析。'));
    fireEvent.click(screen.getByRole('button', { name: /執行生產異常分析/ }));
    expect(screen.getByRole('status')).toHaveTextContent('全部四項資料授權確認');
    expect(screen.getByText('待資料授權')).toBeInTheDocument();
  });

  it('上傳模式完成四項授權後才建立授權紀錄並分析', async () => {
    render(<App />);
    const csv = [
      '工單號碼,品號,品名,訂單數量,已完成數量,預計開始日,預計完成日,目前製程,下一製程,缺料狀態,成套狀態,機台編號,庫存金額,客戶交期',
      'MO-AUTH-01,P-002,授權測試工件,12,5,2026-07-19,2026-07-25,車削,研磨,正常,已成套,MC-02,3000,2026-07-27',
    ].join('\n');
    const file = { name: '授權工單.csv', size: new TextEncoder().encode(csv).byteLength, type: 'text/csv', text: async () => csv } as File;
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('檔案已完成預覽'));
    for (const checkbox of screen.getAllByRole('checkbox')) fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('button', { name: /執行生產異常分析/ }));
    expect(screen.getByRole('status')).toHaveTextContent('分析完成：1 筆有效工單');
    expect(screen.getByText('授權時間').parentElement).not.toHaveTextContent('—');
    expect(screen.getAllByText('已授權').length).toBeGreaterThan(0);
  });

  it('導入需求評估在本機產生結構化建議且不發送網路請求', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<App />);
    const form = screen.getByRole('button', { name: '產生導入建議' }).closest('form')!;
    for (const select of form.querySelectorAll('select')) fireEvent.change(select, { target: { value: select.options[1].value } });
    fireEvent.submit(form);
    const result = screen.getByText('導入建議已產生').closest('[role="status"]') as HTMLElement;
    expect(within(result).getByText('建議方案')).toBeInTheDocument();
    expect(within(result).getByText('工單規模摘要')).toBeInTheDocument();
    expect(within(result).getByText('資料來源摘要')).toBeInTheDocument();
    expect(within(result).getByText('核心問題')).toBeInTheDocument();
    expect(within(result).getByText('建議第一階段導入方式')).toBeInTheDocument();
    expect(result).toHaveTextContent('未傳送或儲存任何資料');
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('效益試算使用新台幣與每月格式', () => {
    render(<App />);
    const costResult = screen.getByText('每月預估時間成本差異').parentElement!;
    expect(costResult).toHaveTextContent('每月預估時間成本差異NT$2,021～NT$4,042／月');
    expect(screen.getByText(/此結果為初步試算，不代表實際節省或收益/)).toBeInTheDocument();
  });
});
