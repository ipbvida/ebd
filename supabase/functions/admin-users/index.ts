const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return json({ message: "Metodo nao permitido." }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return json({ message: "Secrets do Supabase ausentes." }, 500);
  }

  const jwt = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!jwt) return json({ message: "Autenticacao necessaria." }, 401);

  const callerResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: serviceRoleKey,
      authorization: `Bearer ${jwt}`,
    },
  });
  const caller = await callerResponse.json();
  if (!callerResponse.ok || !caller?.id)
    return json({ message: "Sessao invalida." }, 401);

  const callerProfile = await serviceFetch(
    `${supabaseUrl}/rest/v1/profiles?id=eq.${caller.id}&select=role,room`,
    serviceRoleKey,
  ).then((rows) => rows[0]);

  if (!["admin", "teacher"].includes(callerProfile?.role)) {
    return json({ message: "Sem permissao para criar usuarios." }, 403);
  }

  const payload = await request.json();
  if (payload.action === "update-access") {
    if (!payload.userId || !payload.password) {
      return json({ message: "Usuario e nova senha sao obrigatorios." }, 400);
    }
    const updateResponse = await fetch(
      `${supabaseUrl}/auth/v1/admin/users/${payload.userId}`,
      {
        method: "PUT",
        headers: {
          apikey: serviceRoleKey,
          authorization: `Bearer ${serviceRoleKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          password: payload.password,
          user_metadata: { firstAccess: payload.firstAccess !== false },
        }),
      },
    );
    const updated = await updateResponse.json().catch(() => ({}));
    if (!updateResponse.ok)
      return json({ message: updated.message || "Falha ao redefinir acesso." }, 400);
    return json({ ok: true });
  }

  if (payload.action === "delete-user") {
    if (!payload.userId) return json({ message: "Usuario obrigatorio." }, 400);
    if (payload.userId === caller.id)
      return json({ message: "Voce nao pode excluir seu proprio usuario." }, 400);
    const deleteResponse = await fetch(
      `${supabaseUrl}/auth/v1/admin/users/${payload.userId}`,
      {
        method: "DELETE",
        headers: {
          apikey: serviceRoleKey,
          authorization: `Bearer ${serviceRoleKey}`,
        },
      },
    );
    if (!deleteResponse.ok) {
      const error = await deleteResponse.json().catch(() => ({}));
      return json({ message: error.message || "Falha ao excluir usuario." }, 400);
    }
    await serviceFetch(
      `${supabaseUrl}/rest/v1/ebd_records?external_id=eq.${payload.userId}`,
      serviceRoleKey,
      { method: "DELETE" },
    ).catch(() => null);
    await serviceFetch(
      `${supabaseUrl}/rest/v1/profiles?id=eq.${payload.userId}`,
      serviceRoleKey,
      { method: "DELETE" },
    ).catch(() => null);
    return json({ ok: true });
  }

  if (!payload.email || !payload.password || !payload.name) {
    return json({ message: "Nome, e-mail e senha sao obrigatorios." }, 400);
  }
  if (callerProfile.role === "teacher" && payload.role !== "student") {
    return json({ message: "Professor cria apenas alunos." }, 403);
  }

  const createResponse = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      apikey: serviceRoleKey,
      authorization: `Bearer ${serviceRoleKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      email: payload.email,
      password: payload.password,
      email_confirm: true,
      user_metadata: {
        name: payload.name,
        role: payload.role || "student",
        room: payload.room || callerProfile.room || "",
      },
    }),
  });
  const created = await createResponse.json();
  if (!createResponse.ok) {
    return json({ message: created.message || "Falha ao criar usuario." }, 400);
  }

  const profile = {
    id: created.id,
    email: payload.email,
    name: payload.name,
    role: payload.role || "student",
    room: payload.room || callerProfile.room || "",
    avatar: payload.avatar || "",
    age_group: payload.ageGroup || "",
    country: payload.country || "Brasil",
  };

  await serviceFetch(`${supabaseUrl}/rest/v1/profiles?on_conflict=id`, serviceRoleKey, {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify(profile),
  });

  await serviceFetch(
    `${supabaseUrl}/rest/v1/ebd_records?on_conflict=external_id`,
    serviceRoleKey,
    {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({
      external_id: created.id,
      kind: "user",
      owner_id: caller.id,
      room_id: profile.room,
      status: "active",
      visibility: "private",
      payload_json: { ...payload, id: created.id, password: undefined },
    }),
    },
  );

  return json({ user: { id: created.id, ...profile } });
});

async function serviceFetch(
  url: string,
  serviceRoleKey: string,
  init: RequestInit = {},
) {
  const response = await fetch(url, {
    ...init,
    headers: {
      apikey: serviceRoleKey,
      authorization: `Bearer ${serviceRoleKey}`,
      "content-type": "application/json",
      ...(init.headers || {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.message || payload.msg || "Erro Supabase.");
  }
  return payload;
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "content-type": "application/json; charset=utf-8",
    },
  });
}
