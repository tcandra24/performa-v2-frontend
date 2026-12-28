export interface ApiProfile {
  created_at: string | null;
  email_verified_at: string | null;
  roles: { name: string; permissions: string[] }[];
  direct_permissions: string[];
  employee: {
    nik: string | null;
    employment_type: "regular" | "outsourcing" | "intern" | null;
    position: string | null;
    department: string | null;
    branch: string | null;
    company: string | null;
    start_date: string | null;
    manager: { name: string; position: string | null } | null;
    concurrent: { id: string; title: string | null; department: string | null; branch: string | null }[];
  } | null;
  summary: { assessable: number; direct: number; special: number; draft: number; rejected: number };
}

export interface ApiSession {
  id: string;
  device: string;
  created_at: string;
  last_used_at: string | null;
  is_current: boolean;
}

export interface PasswordInput {
  current_password: string;
  password: string;
  password_confirmation: string;
}
