export class ApiClient {
  constructor(apiBase = "", supabase = {}) {
    this.apiBase = apiBase.replace(/\/$/, "");
    this.supabaseUrl = (supabase.url || "").replace(/\/$/, "");
    this.supabaseAnonKey = supabase.anonKey || "";
  }

  get isConfigured() {
    return Boolean(this.apiBase || (this.supabaseUrl && this.supabaseAnonKey));
  }

  get usesSupabase() {
    return Boolean(this.supabaseUrl && this.supabaseAnonKey);
  }

  async request(path, { token = "", headers = {}, ...options } = {}) {
    if (this.usesSupabase) return this.supabaseRequest(path, { token, headers, ...options });

    const response = await fetch(`${this.apiBase}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    });
    if (response.status === 204) return null;
    const payload = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(
        payload.message || "Não foi possível concluir a operação.",
      );
    return payload;
  }

  async login({ email, password }) {
    if (!this.usesSupabase) {
      return this.request("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
    }

    const auth = await this.supabaseAuthRequest("/token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    const profile = await this.getProfile(auth.access_token, auth.user.id);
    return {
      token: auth.access_token,
      refreshToken: auth.refresh_token,
      user: {
        id: auth.user.id,
        email: auth.user.email,
        name: profile?.name || auth.user.user_metadata?.name || auth.user.email,
        role: profile?.role || auth.user.user_metadata?.role || "student",
        room: profile?.room || auth.user.user_metadata?.room || "",
        roomId: profile?.room_id || auth.user.user_metadata?.room_id || "",
        roomIds:
          profile?.room_ids ||
          auth.user.user_metadata?.roomIds ||
          (profile?.room || auth.user.user_metadata?.room
            ? [profile?.room || auth.user.user_metadata?.room]
            : []),
        ageGroup: profile?.age_group || auth.user.user_metadata?.ageGroup || "",
        birthDate: profile?.birth_date || auth.user.user_metadata?.birthDate || "",
        firstAccess: auth.user.user_metadata?.firstAccess || false,
        avatar: profile?.avatar || "",
      },
    };
  }

  async registerStudent({ name, email, password, ageGroup = "", birthDate = "" }) {
    if (!this.usesSupabase) {
      return this.request("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          password,
          role: "student",
          ageGroup,
          birthDate,
        }),
      });
    }

    return this.supabaseAuthRequest("/signup", {
      method: "POST",
      body: JSON.stringify({
        email,
        password,
        data: {
          name,
          role: "student",
          age_group: ageGroup,
          birth_date: birthDate,
          country: "Brasil",
          firstAccess: false,
        },
      }),
    });
  }

  async getProfile(token, userId) {
    const result = await this.supabaseRequest(
      `/profiles?id=eq.${encodeURIComponent(userId)}&select=*`,
      { token },
    );
    return result[0] || null;
  }

  async listRecords(token, kind = "") {
    const query = new URLSearchParams({
      select: "*",
      order: "created_at.desc",
    });
    if (kind) query.set("kind", `eq.${kind}`);
    const rows = await this.supabaseRequest(`/ebd_records?${query}`, { token });
    return {
      data: rows.map((row) => ({
        id: row.id,
        externalId: row.external_id,
        kind: row.kind,
        ownerId: row.owner_id,
        roomId: row.room_id,
        status: row.status,
        visibility: row.visibility,
        payload: row.payload_json || {},
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
    };
  }

  async createRecord(token, kind, payload) {
    const body = {
      external_id: payload.id || crypto.randomUUID(),
      kind,
      owner_id: payload.ownerId || payload.creatorId || null,
      room_id: payload.roomId || payload.room || null,
      status: payload.status || "active",
      visibility: payload.visibility || "private",
      payload_json: payload,
    };
    const rows = await this.supabaseRequest("/ebd_records?select=*", {
      method: "POST",
      token,
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(body),
    });
    return { data: rows[0] };
  }

  async upsertRecord(token, kind, payload) {
    if (!this.usesSupabase)
      return this.request("/records", {
        method: "POST",
        token,
        body: JSON.stringify({ kind, payload }),
      });

    const body = {
      external_id: payload.id || crypto.randomUUID(),
      kind,
      owner_id: payload.ownerId || payload.creatorId || null,
      room_id: payload.roomId || payload.room || null,
      status: payload.status || "active",
      visibility: payload.visibility || "private",
      payload_json: payload,
    };
    const row = await this.supabaseRpc("ebd_upsert_record", {
      token,
      body: {
        record_kind: kind,
        record_payload: payload,
        record_body: body,
      },
    });
    return { data: row };
  }

  async deleteRecord(token, externalId) {
    if (!this.usesSupabase)
      return this.request(`/records/${encodeURIComponent(externalId)}`, {
        method: "DELETE",
        token,
      });
    return this.supabaseRequest(
      `/ebd_records?external_id=eq.${encodeURIComponent(externalId)}`,
      { method: "DELETE", token },
    );
  }

  async updateUserAccess(token, payload) {
    return this.supabaseRpc("ebd_admin_reset_user_password", {
      token,
      body: {
        target_user_id: payload.userId,
        new_password: payload.password,
        first_access: payload.firstAccess !== false,
      },
    });
  }

  async requestPasswordReset(email) {
    if (!this.usesSupabase)
      return this.request("/auth/password-reset-request", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
    return this.supabaseRpc("ebd_request_password_reset", {
      body: { user_email: email },
    });
  }

  async changeOwnPassword(token, payload) {
    return this.supabaseRpc("ebd_change_own_password", {
      token,
      body: {
        current_password: payload.currentPassword,
        new_password: payload.newPassword,
      },
    });
  }

  async deleteUser(token, userId) {
    return this.supabaseRpc("ebd_admin_delete_user", {
      token,
      body: { target_user_id: userId },
    });
  }

  async createUser(token, payload) {
    if (!this.usesSupabase)
      return this.request("/records", {
        method: "POST",
        token,
        body: JSON.stringify({ kind: "user", payload }),
      });
    return this.supabaseRpc("ebd_admin_create_user", {
      token,
      body: { payload },
    });
  }

  async supabaseRpc(name, { token = "", body = {} } = {}) {
    return this.supabaseRequest(`/rpc/${name}`, {
      method: "POST",
      token,
      body: JSON.stringify(body),
    });
  }

  async supabaseFunction(name, { token = "", headers = {}, ...options } = {}) {
    const response = await fetch(`${this.supabaseUrl}/functions/v1/${name}`, {
      ...options,
      headers: {
        apikey: this.supabaseAnonKey,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...headers,
      },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(
        payload.message || payload.error || "Erro na Edge Function.",
      );
    return payload;
  }

  async supabaseRequest(path, { token = "", headers = {}, ...options } = {}) {
    const response = await fetch(`${this.supabaseUrl}/rest/v1${path}`, {
      ...options,
      headers: {
        apikey: this.supabaseAnonKey,
        Authorization: `Bearer ${token || this.supabaseAnonKey}`,
        "Content-Type": "application/json",
        ...headers,
      },
    });
    if (response.status === 204) return null;
    const payload = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(payload.message || payload.msg || "Erro no Supabase.");
    return payload;
  }

  async supabaseAuthRequest(path, options = {}) {
    const response = await fetch(`${this.supabaseUrl}/auth/v1${path}`, {
      ...options,
      headers: {
        apikey: this.supabaseAnonKey,
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(payload.error_description || payload.msg || payload.message || "Falha no login.");
    return payload;
  }
}
