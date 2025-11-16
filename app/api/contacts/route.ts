import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const cellId = searchParams.get("cell_id");
  const cellIds = searchParams.getAll("cell_id"); // support multiple

  // Mock database of contacts assigned to specific cells
  const mockContacts = [
    { id: 1, name: "Alice Johnson", email: "alice@example.com", assignedCells: ["sq_-0.128_51.506_50m", "sq_-0.127_51.507_50m"] },
    { id: 2, name: "Bob Smith", email: "bob@example.com", assignedCells: ["sq_-0.130_51.508_50m"] },
    { id: 3, name: "Charlie Brown", email: "charlie@example.com", assignedCells: ["sq_-0.127_51.507_50m"] },
  ];

  // Filter logic
  const matched = mockContacts.filter(contact =>
    contact.assignedCells.some(c =>
      cellIds.length ? cellIds.includes(c) : c === cellId
    )
  );

  // Return a simple JSON response
  return NextResponse.json({
    query: cellIds.length ? cellIds : [cellId],
    count: matched.length,
    contacts: matched,
  });
}
