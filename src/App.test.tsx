import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('CNC 早安廠長首頁', () => {
  it('呈現核心儀表板與 Demo 安全限制', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /早安，廠長/ })).toBeInTheDocument();
    expect(screen.getByText('今日工單數')).toBeInTheDocument();
    expect(screen.getByText('今日行動建議')).toBeInTheDocument();
    expect(screen.getByText(/不連接 MES、SAP、金流、Email 或 LINE/)).toBeInTheDocument();
  });
});
