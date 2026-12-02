export interface PublicUser {
  id: string;
  name: string;
  email: string;
  created_at: string;
  updated_at: string;
}

export interface LoginResponse {
  token: string;
  expires_at: number;
  user: PublicUser;
}

export interface Transfer {
  shared_id: string;
  file_name: string;
  file_size: number;
  peer_email: string;
  expiration_date: string;
  created_at: string;
}

export interface FilePage {
  items: Transfer[];
  total: number;
  page: number;
  limit: number;
}
