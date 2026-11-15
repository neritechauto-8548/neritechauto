export interface User {
  [prop: string]: any;

  id?: number | string | null;
  name?: string;
  email?: string;
  avatar?: string;
  roles?: any[];
  funcoes?: string[];
  administrador?: boolean;
  permissions?: any[];
  planoNivel?: number;
  assinaturaAtiva?: boolean;
  subscriptionStatus?: string;
  stripeUrl?: string;
}

export interface Token {
  [prop: string]: any;

  access_token: string;
  token_type?: string;
  expires_in?: number;
  exp?: number;
  refresh_token?: string;
}
