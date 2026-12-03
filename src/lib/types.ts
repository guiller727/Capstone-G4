export type Priority = 'Low' | 'Medium' | 'High' | 'Urgent';

interface Base {
  id: number;
  created_at: string;
  updated_at: string;
}

export interface Member extends Base { name: string; role: string | null; notes: string | null }
export interface Chapter extends Base { number: string; title: string; completed: boolean; notes: string | null; sort_order: number }
export interface Section extends Base { chapter_id: number; title: string; completed: boolean; notes: string | null; sort_order: number }
export interface Task extends Base {
  title: string; description: string | null; category: string; priority: Priority;
  due_date: string | null; completed: boolean; completed_at: string | null; notes: string | null;
}
export interface Reminder extends Base {
  title: string; description: string | null; remind_date: string; remind_time: string | null;
  priority: Priority; completed: boolean; task_id: number | null;
}
export interface Component extends Base {
  name: string; description: string | null; planned_qty: number | null; purchased_qty: number; available_qty: number;
  status: string; estimated_price: number | null; actual_price: number | null; supplier: string | null;
  purchase_date: string | null; acquired: boolean; notes: string | null; sort_order: number;
}
export interface Expense extends Base {
  member_id: number; component_id: number | null; item: string; quantity: number; unit_price: number; total: number;
  purchase_date: string | null; paid: boolean; paid_date: string | null; remarks: string | null;
}
export interface SoftwareTask extends Base {
  name: string; description: string | null; status: string; priority: Priority; completed: boolean; notes: string | null; sort_order: number;
}
export interface TestCase extends Base {
  test_code: string; description: string; pcb_type: string | null; pcb_side: 'Front' | 'Back';
  expected_result: string | null; actual_result: string | null; status: 'Not Tested' | 'Pass' | 'Fail' | 'Review';
  date_tested: string | null; notes: string | null;
}
export interface Milestone extends Base {
  title: string; description: string | null; target_date: string | null; completed: boolean; completed_date: string | null; sort_order: number;
}
export interface Activity { id: number; action: string; resource: string; record_id: number | null; message: string; created_at: string }

export interface AppState {
  members: Member[];
  chapters: Chapter[];
  chapter_sections: Section[];
  tasks: Task[];
  reminders: Reminder[];
  components: Component[];
  expenses: Expense[];
  software_tasks: SoftwareTask[];
  test_cases: TestCase[];
  milestones: Milestone[];
  activity_logs: Activity[];
}

export type ResourceName = Exclude<keyof AppState, 'activity_logs'>;

export const PRIORITIES: Priority[] = ['Low', 'Medium', 'High', 'Urgent'];
export const TASK_CATEGORIES = [
  'Research and Documentation',
  'Hardware Development',
  'Software Development',
  'AI Model Development',
  'PCB Inspection and Testing',
  'System Integration',
  'Evaluation and Validation',
  'Presentation and Defense',
  'Administrative / Other',
];
export const COMPONENT_STATUSES = ['Not Purchased', 'Partially Purchased', 'Purchased', 'Acquired / Available', 'Not Needed'];
export const SOFTWARE_STATUSES = ['Not Started', 'In Progress', 'Testing', 'Blocked', 'Done'];
export const TEST_STATUSES = ['Not Tested', 'Pass', 'Fail', 'Review'] as const;

export const EMPTY_STATE: AppState = {
  members: [], chapters: [], chapter_sections: [], tasks: [], reminders: [], components: [],
  expenses: [], software_tasks: [], test_cases: [], milestones: [], activity_logs: [],
};
