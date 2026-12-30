import { z } from "zod";

// Browsers only hand out addresses on these services. Anything else is refused so the server cannot be aimed elsewhere.
const PUSH_HOSTS = /(^fcm\.googleapis\.com|\.push\.services\.mozilla\.com|\.notify\.windows\.com|^web\.push\.apple\.com)$/;

const endpoint = z.url({ protocol: /^https$/ }).max(1000).refine((value) => PUSH_HOSTS.test(new URL(value).hostname), "This browser's push service is not supported");

export const subscribeSchema = z.object({ endpoint, keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }) });
export const unsubscribeSchema = z.object({ endpoint: z.string().max(1000) });
