export class RecordRepository {
  constructor(apiClient, tokenProvider) {
    this.apiClient = apiClient;
    this.tokenProvider = tokenProvider;
  }

  list(kind) {
    if (this.apiClient.usesSupabase)
      return this.apiClient.listRecords(this.tokenProvider(), kind);
    return this.apiClient.request(`/records?kind=${encodeURIComponent(kind)}`, {
      token: this.tokenProvider(),
    });
  }

  create(kind, payload) {
    if (this.apiClient.usesSupabase)
      return this.apiClient.createRecord(this.tokenProvider(), kind, payload);
    return this.apiClient.request("/records", {
      method: "POST",
      token: this.tokenProvider(),
      body: JSON.stringify({ kind, payload }),
    });
  }

  update(recordId, payload) {
    return this.apiClient.request(`/records/${recordId}`, {
      method: "PATCH",
      token: this.tokenProvider(),
      body: JSON.stringify({ payload }),
    });
  }

  delete(recordId) {
    return this.apiClient.request(`/records/${recordId}`, {
      method: "DELETE",
      token: this.tokenProvider(),
    });
  }
}
