import { Router } from "express";

const meetingNotFound = (response) =>
  response.status(404).json({
    error: { code: "meeting_not_found", message: "Meeting not found" },
  });

export function createMeetingRouter({ store }) {
  const router = Router();

  router.get("/", (request, response) => {
    const { sort = "title", order = "asc" } = request.query;
    // Valorile repetate/structurate (tablouri/obiecte) nu sunt egale cu sirurile acceptate -> 400.
    if (sort !== "title" || (order !== "asc" && order !== "desc")) {
      return response.status(400).json({
        error: { code: "invalid_sort", message: "Use sort=title and order=asc or desc" },
      });
    }
    const meetings = [...store.list()]; // sortam o copie, nu stocarea
    const direction = order === "desc" ? -1 : 1; // FIX 4: aplicam ordinea ceruta
    meetings.sort((a, b) => direction * (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));
    return response.json({ data: meetings });
  });

  router.get("/:meetingId", (request, response) => {
    const meeting = store.find(request.params.meetingId);
    if (!meeting) {
      return meetingNotFound(response); // FIX 1: ramura lipsa raspunde mereu
    }
    return response.json({ data: meeting }); // FIX 3: incadrare in data
  });

  router.post("/:meetingId/accept", (request, response) => {
    const meeting = store.find(request.params.meetingId);
    if (!meeting) {
      return meetingNotFound(response);
    }
    if (meeting.accepted) {
      return response.status(409).json({ // FIX 2: conflict = 409, nu 200
        error: { code: "already_accepted", message: "Invitation already accepted" },
      });
    }
    return response.json({ data: store.accept(meeting.id) });
  });

  return router;
}
