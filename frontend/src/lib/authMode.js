export const clerkEnabled = process.env.NEXT_PUBLIC_ENABLE_CLERK === 'true' &&
  Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
