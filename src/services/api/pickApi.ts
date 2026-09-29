import {config} from '../../config/config';
import {apiClient} from './client';
import {delay} from '../../mock';

export interface ReportPickIssueParams {
  orderId: string;
  sku: string;
  binId: string;
  issueType: string;
  deviceId?: string;
  notes?: string;
}

export interface ReportPickIssueResult {
  pickIssueId: string;
  nextAction: string;
  binId?: string;
}

export const pickApi = {
  async reportIssue(params: ReportPickIssueParams): Promise<ReportPickIssueResult> {
    if (config.USE_MOCK) {
      await delay(150);
      return {pickIssueId: `issue-${Date.now()}`, nextAction: 'SKIP_ITEM'};
    }
    return apiClient.post<ReportPickIssueResult>('/pick/report-issue', params, {retry: false});
  },
};
