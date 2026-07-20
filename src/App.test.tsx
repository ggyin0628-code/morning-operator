import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from './App';

describe('CNC 早安廠長首頁', () => {
  it('呈現核心儀表板與 Demo 安全限制', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /早安，廠長/ })).toBeInTheDocument();
    expect(screen.getByText('今日工單數')).toBeInTheDocument();
    expect(screen.getByText('今日行動建議')).toBeInTheDocument();
    expect(screen.getByText(/不連接 MES、SAP、金流、Email 或 LINE/)).toBeInTheDocument();
  });

  it('授權未勾選時禁止分析，全部勾選後才建立結果', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /執行生產異常分析/ }));
    expect(screen.getByRole('status')).toHaveTextContent('全部四項資料授權確認');
    for (const checkbox of screen.getAllByRole('checkbox')) fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('button', { name: /執行生產異常分析/ }));
    expect(screen.getByRole('status')).toHaveTextContent('分析完成：24 筆有效工單');
    expect(screen.getByRole('button', { name: /下載每日報告/ })).toBeEnabled();
  });

  it('Demo 評估表單不呼叫外部傳送', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<App />);
    const form = screen.getByRole('button', { name: '送出 Demo 評估' }).closest('form')!;
    for (const select of form.querySelectorAll('select')) fireEvent.change(select, { target: { value: select.options[1].value } });
    fireEvent.submit(form);
    expect(screen.getByText('Demo 評估已在本機完成')).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
