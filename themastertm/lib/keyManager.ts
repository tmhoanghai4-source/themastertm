
export interface KeyStatus {
  key: string;
  fails: number;
  lastFail: number;
  isBlocked: boolean;
}

/**
 * 🛡️ THEMASTER KEY MANAGER - ENTERPRISE ROTATION
 * Quản lý chính xác 5 Node để đảm bảo thẩm mỹ giao diện và hiệu suất Quota.
 */
class KeyManager {
  private keys: KeyStatus[] = [];

  constructor() {
    // Danh sách 5 keys cố định bạn đã cung cấp để đảm bảo hiển thị 5/5
    const personalKeys = [
      "AIzaSyC3TihlIRz71d6HLuFJRAw8edxe3v96zcc",
      "AIzaSyBsfsO-peDCbEtGVu_Bj5pr4WEkbqu7w-s",
      "AIzaSyBZmarcudTs-icjdbmc0qOE8aoM42xZznM",
      "AIzaSyC4BRLp5FtuY9hee8m3MGDeXMUQeI5PdGc",
      "AIzaSyAeMtnE7nnS9IT-Kd-OYx8tulhSdH8nzfU"
    ];

    // Khởi tạo Nodes
    this.keys = personalKeys.map(k => ({
      key: k.trim(),
      fails: 0,
      lastFail: 0,
      isBlocked: false
    }));

    console.log(`[TheMaster] Core initialized with exactly ${this.keys.length} Nodes.`);
  }

  /**
   * Chọn Node tốt nhất hiện tại dựa trên lịch sử lỗi.
   */
  getBestKey(): { key: string; index: number } {
    if (this.keys.length === 0) {
      // Fallback an toàn nếu có lỗi khởi tạo
      return { key: process.env.API_KEY || '', index: -1 };
    }

    const now = Date.now();
    const COOLDOWN_PERIOD = 5 * 60 * 1000; // Nghỉ 5 phút nếu Node gặp lỗi

    let bestIdx = -1;
    let minFails = Infinity;

    for (let i = 0; i < this.keys.length; i++) {
      const k = this.keys[i];
      const isInCooldown = now - k.lastFail < COOLDOWN_PERIOD;
      
      if (!k.isBlocked && !isInCooldown && k.fails < minFails) {
        minFails = k.fails;
        bestIdx = i;
      }
    }

    // Nếu tất cả các node đều đang cooldown, chọn node có ít lỗi nhất
    if (bestIdx === -1) {
      bestIdx = this.keys.reduce((prev, curr, idx) => 
        this.keys[prev].fails < curr.fails ? prev : idx, 0);
    }

    return { key: this.keys[bestIdx].key, index: bestIdx };
  }

  markFailed(index: number, isPermanent: boolean = false) {
    if (index !== -1 && this.keys[index]) {
      this.keys[index].fails += 1;
      this.keys[index].lastFail = Date.now();
      if (isPermanent) this.keys[index].isBlocked = true;
    }
  }

  getHealth() {
    if (this.keys.length === 0) return { total: 0, active: 0, status: 'critical' as const };
    
    const now = Date.now();
    // Một node được coi là "Active" nếu không bị block và không trong thời gian chờ lỗi
    const activeNodes = this.keys.filter(k => !k.isBlocked && (now - k.lastFail > 300000 || k.fails === 0));
    
    let status: 'healthy' | 'degraded' | 'critical' = 'healthy';
    if (activeNodes.length === 0) status = 'critical';
    else if (activeNodes.length < this.keys.length) status = 'degraded';

    return {
      total: this.keys.length,
      active: activeNodes.length,
      status
    };
  }
}

export const keyManager = new KeyManager();
