import {config} from '../../config/config';
import {apiClient} from './client';
import {delay} from '../../mock';

export interface DashboardStatistics {
  todayCompleted: number;
  accuracyPercent: number;
  averagePickTimeSeconds: number;
  slaCompliance: number;
}

export interface DashboardShift {
  startTime: string;
  endTime: string;
  hoursWorked: number;
  remainingTime: number;
  breakScheduled: string;
}

export interface DashboardNotification {
  id: string;
  title: string;
  body: string;
  at: string;
}

export interface DashboardData {
  user: {name: string; deviceId: string; role: string};
  goals: {dailyTarget: number; shiftTarget: number; type: string};
  statistics: DashboardStatistics;
  status: {
    current: string;
    assignmentMode: string;
    connectionStatus: string;
    nextOrderETA: null;
    queuePosition: null;
  };
  shift: DashboardShift;
  notifications: DashboardNotification[];
}

function formatAvgTime(seconds: number): string {
  if (seconds === 0) return 'N/A';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s avg` : `${s}s avg`;
}

export const dashboardApi = {
  async get(): Promise<DashboardData> {
    if (config.USE_MOCK) {
      await delay(200);
      return {
        user: {name: 'Ravi Kumar', deviceId: 'HHD-07', role: 'picker'},
        goals: {dailyTarget: 50, shiftTarget: 25, type: 'orders'},
        statistics: {todayCompleted: 18, accuracyPercent: 99, averagePickTimeSeconds: 161, slaCompliance: 96},
        status: {current: 'waiting', assignmentMode: 'auto', connectionStatus: 'online', nextOrderETA: null, queuePosition: null},
        shift: {startTime: '09:00', endTime: '17:00', hoursWorked: 4, remainingTime: 4, breakScheduled: '12:00-12:30'},
        notifications: [],
      };
    }
    return apiClient.get<DashboardData>('/dashboard');
  },

  /** Converts raw statistics into operator display strings. */
  formatStats(stats: DashboardStatistics) {
    return {
      todayComplete: stats.todayCompleted,
      accuracy: `${stats.accuracyPercent}%`,
      avgTime: formatAvgTime(stats.averagePickTimeSeconds),
    };
  },
};
