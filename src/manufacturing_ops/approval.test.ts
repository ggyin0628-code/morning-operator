import { describe, expect, it } from 'vitest';
import { blockConsequentialAction, consequentialActions } from './approval';

describe('正式營運操作護欄', () => {
  it('所有外部或不可逆動作都固定為 Demo 不執行', () => {
    expect(consequentialActions).toHaveLength(8);
    for (const action of consequentialActions) {
      const result = blockConsequentialAction(action.id);
      expect(result.executed).toBe(false);
      expect(result.approvalStatus).toBe('Demo 不執行');
      expect(result.reason).toContain('不執行');
    }
  });
});
