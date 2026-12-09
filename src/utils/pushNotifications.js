import axiosClient from '../api/axiosClient';

const registrationKey = 'appchat.pushSubscription';
const subscriptionApi = '/api/push/subscriptions';

export const supportsPush = () => window.isSecureContext &&
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export const getStoredPush = () => {
  try {
    return JSON.parse(localStorage.getItem(registrationKey));
  } catch {
    return null;
  }
};

export const getPushRegistration = () => navigator.serviceWorker.getRegistration('/push-sw.js');

export const enablePush = async (publicKey, userId) => {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return false;

  const registration = await navigator.serviceWorker.ready;
  const key = Uint8Array.from(atob(publicKey.replace(/-/g, '+').replace(/_/g, '/')), (character) =>
    character.charCodeAt(0)
  );
  let subscription = await registration.pushManager.getSubscription();
  if (subscription) {
    const existingKey = new Uint8Array(subscription.options.applicationServerKey ?? []);
    if (getStoredPush()?.userId !== userId || key.length !== existingKey.length ||
        key.some((byte, index) => byte !== existingKey[index])) {
      await subscription.unsubscribe();
      subscription = null;
    }
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const { data } = await axiosClient.post(subscriptionApi, subscription.toJSON());
  localStorage.setItem(registrationKey, JSON.stringify({ id: data.id, userId }));
  return true;
};

export const disablePush = async (userId) => {
  const stored = getStoredPush();
  if (!stored || stored.userId !== userId) return;

  try {
    await axiosClient.delete(`${subscriptionApi}/${stored.id}`, { timeout: 3000 });
  } finally {
    try {
      if (supportsPush()) {
        const registration = await getPushRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        await subscription?.unsubscribe();
        const notifications = await registration?.getNotifications();
        notifications?.forEach((notification) => notification.close());
      }
    } finally {
      localStorage.removeItem(registrationKey);
    }
  }
};

export const pushConversationId = (search) => {
  const id = new URLSearchParams(search).get('conversation');
  return id && /^[a-f0-9]{24}$/i.test(id) ? id.toLowerCase() : null;
};
