import api from '../config/api';

const unwrap = (response) => response.data?.data ?? response.data;

export async function getPalsMe() {
  return unwrap(await api.get('/pals/me'));
}

export async function getPalsActivities(tripId) {
  return unwrap(await api.get('/pals/activities', { params: { tripId } }));
}

export async function createPalsActivity(payload) {
  return unwrap(await api.post('/pals/activities', payload));
}

export async function joinPalsActivity(activityId) {
  return unwrap(await api.post(`/pals/activities/${activityId}/join`));
}

export async function respondPalsActivity(activityId, joinId, status) {
  return unwrap(await api.post(`/pals/activities/${activityId}/requests/${joinId}/respond`, { status }));
}

export async function getPalsInvitations() {
  return unwrap(await api.get('/pals/invitations'));
}

export async function getPalsMessages(invitationId) {
  return unwrap(await api.get(`/pals/invitations/${invitationId}/messages`));
}

export async function sendPalsMessage(invitationId, content) {
  const requestId = `pals-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return unwrap(await api.post(`/pals/invitations/${invitationId}/messages`, { content, requestId }));
}

export async function getPalsChatInvitation(otherUserId, activity, destination) {
  const result = await getPalsInvitations();
  return (result.invitations || []).find((item) =>
    item.status === 'ACCEPTED' &&
    item.other?.userId === otherUserId &&
    item.activity === activity &&
    item.destination === destination
  ) || null;
}
