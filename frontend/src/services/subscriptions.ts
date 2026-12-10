// Subscription domain type, mirrors the backend payload
// (server/subscription/domain/subscription.go).
export type Subscription = {
  id: string
  url: string
  params: string
  cron_expression: string
}

// Payload used to create a new subscription. The server assigns the id.
export type NewSubscription = Omit<Subscription, 'id'>
