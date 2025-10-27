import { ConversationComparison } from "@/components/conversation-comparison"
import { getConversations } from "@/lib/get-conversations"

export default async function Home() {
  const conversations = await getConversations().catch((error) => {
    console.error("Failed to load conversations", error)
    return []
  })

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto p-6 max-w-[1400px]">
        <header className="mb-8">
          <h1 className="text-3xl font-semibold text-foreground mb-2">Chat Comparison</h1>
          <p className="text-muted-foreground">Compare admin and bot responses</p>
        </header>

        <ConversationComparison conversations={conversations} />
      </div>
    </main>
  )
}
