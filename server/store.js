import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "..", "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

export const DEFAULT_ROWS = ["A", "B", "C", "D", "E", "F"];
export const DEFAULT_COLS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const ALL_SEATS = DEFAULT_ROWS.flatMap((r) => DEFAULT_COLS.map((c) => `${r}${c}`));

function buildInitialData() {
  const now = Date.now();
  const min = 60 * 1000;
  const day = 24 * 60 * 60 * 1000;
  const demoHash = bcrypt.hashSync("demo123", 10);
  const adminHash = bcrypt.hashSync("admin123", 10);

  const users = [
    {
      id: "user_priya",
      name: "Priya Nair",
      email: "priya@cineplus.in",
      phone: "+91 98450 11223",
      passwordHash: demoHash,
      role: "USER",
      subscription: {
        status: "ACTIVE",
        planName: "CinePlus Prime Pass",
        planPriceInr: 200,
        currentPeriodStart: new Date(now - 3 * day).toISOString(),
        currentPeriodEnd: new Date(now + 27 * day).toISOString(),
        razorpaySubId: "sub_prime_priya_001",
      },
      createdAt: new Date(now - 10 * day).toISOString(),
    },
    {
      id: "user_aarav",
      name: "Aarav Sharma",
      email: "aarav@cineplus.in",
      phone: "+91 98111 44556",
      passwordHash: demoHash,
      role: "USER",
      subscription: null,
      createdAt: new Date(now - 8 * day).toISOString(),
    },
    {
      id: "user_kabir",
      name: "Kabir Rao",
      email: "kabir@cineplus.in",
      phone: "+91 97001 77889",
      passwordHash: demoHash,
      role: "USER",
      subscription: null,
      createdAt: new Date(now - 6 * day).toISOString(),
    },
    {
      id: "user_admin",
      name: "CinePlus Ops Admin",
      email: "admin@cineplus.in",
      phone: "+91 80000 00001",
      passwordHash: adminHash,
      role: "ADMIN",
      subscription: null,
      createdAt: new Date(now - 30 * day).toISOString(),
    },
  ];

  // 14 Blockbuster Movies: 5 Telugu, 5 Hindi, 4 English (incl. Marvel Doomsday)
  const movies = [
    // ---------- TELUGU (5) ----------
    {
      id: "mov_pushpa2",
      title: "Pushpa 2: The Rule",
      tagline: "Wildfire takes over the syndicate.",
      genre: "Action / Mass Drama",
      language: "Telugu",
      format: "IMAX 2D",
      durationMin: 179,
      rating: "UA 16+",
      imdb: 8.6,
      releaseDate: "2026-12-05",
      director: "Sukumar",
      cast: ["Allu Arjun", "Rashmika Mandanna", "Fahadh Faasil"],
      synopsis:
        "Pushpa Raj expands his red sandalwood empire across borders while facing an all-out war with SP Bhanwar Singh Shekhawat.",
      posterPath: "/posters/pushpa-2.jpg",
      accentColor: "#f59e0b",
    },
    {
      id: "mov_kalki",
      title: "Kalki 2898 AD",
      tagline: "The future rises from ancient prophecy.",
      genre: "Sci-Fi / Mythology",
      language: "Telugu",
      format: "IMAX 3D",
      durationMin: 181,
      rating: "UA",
      imdb: 8.8,
      releaseDate: "2026-12-01",
      director: "Nag Ashwin",
      cast: ["Prabhas", "Amitabh Bachchan", "Deepika Padukone", "Kamal Haasan"],
      synopsis:
        "In the dystopian city of Kashi, a bounty hunter crosses paths with ancient immortals guarding humanity's last hope.",
      posterPath: "/posters/kalki-2898.jpg",
      accentColor: "#38bdf8",
    },
    {
      id: "mov_salaar",
      title: "Salaar: Part 1 – Ceasefire",
      tagline: "A vow forged in blood inside Khansaar.",
      genre: "Action / Crime Epic",
      language: "Telugu",
      format: "Dolby Atmos",
      durationMin: 175,
      rating: "A",
      imdb: 8.4,
      releaseDate: "2026-11-28",
      director: "Prashanth Neel",
      cast: ["Prabhas", "Prithviraj Sukumaran", "Shruti Haasan"],
      synopsis:
        "When the brutal city-state of Khansaar descends into betrayal, Deva steps back into the shadows to honor a childhood promise.",
      posterPath: "/posters/salaar.jpg",
      accentColor: "#ef4444",
    },
    {
      id: "mov_spirit",
      title: "Spirit",
      tagline: "No rulebook can hold a fearless officer.",
      genre: "Action / Cop Thriller",
      language: "Telugu",
      format: "Dolby Atmos",
      durationMin: 162,
      rating: "A",
      imdb: 8.7,
      releaseDate: "2026-12-18",
      director: "Sandeep Reddy Vanga",
      cast: ["Prabhas", "Featured Ensemble"],
      synopsis:
        "An intense, uncompromising police officer takes on an international syndicate where justice demands crossing every line.",
      posterPath: "/posters/spirit.jpg",
      accentColor: "#fb7185",
    },
    {
      id: "mov_devara",
      title: "Devara: Part 1",
      tagline: "Fear rules the red sea.",
      genre: "Action / Coastal Drama",
      language: "Telugu",
      format: "IMAX 2D",
      durationMin: 172,
      rating: "UA",
      imdb: 8.1,
      releaseDate: "2026-11-25",
      director: "Koratala Siva",
      cast: ["Jr NTR", "Janhvi Kapoor", "Saif Ali Khan"],
      synopsis:
        "Along forgotten coastal cliffs, a feared chieftain lays down a legacy of courage that his son must confront decades later.",
      posterPath: "/posters/devara.jpg",
      accentColor: "#2dd4bf",
    },

    // ---------- HINDI (5) ----------
    {
      id: "mov_jawan",
      title: "Jawan",
      tagline: "When the nation calls, he answers.",
      genre: "Action / Thriller",
      language: "Hindi",
      format: "IMAX 2D",
      durationMin: 169,
      rating: "UA",
      imdb: 8.4,
      releaseDate: "2026-12-03",
      director: "Atlee",
      cast: ["Shah Rukh Khan", "Nayanthara", "Vijay Sethupathi"],
      synopsis:
        "A prison warden leads a daring squad of women on high-stakes missions to expose corruption and avenge an injustice.",
      posterPath: "/posters/jawan.jpg",
      accentColor: "#fbbf24",
    },
    {
      id: "mov_stree2",
      title: "Stree 2",
      tagline: "O Stree, save Chanderi once more.",
      genre: "Horror / Comedy",
      language: "Hindi",
      format: "Standard 2D",
      durationMin: 147,
      rating: "UA",
      imdb: 8.3,
      releaseDate: "2026-12-10",
      director: "Amar Kaushik",
      cast: ["Rajkummar Rao", "Shraddha Kapoor", "Pankaj Tripathi"],
      synopsis:
        "Chanderi faces a terrifying new headless legend, forcing Vicky and his friends to reunite for laughter and chaos.",
      posterPath: "/posters/stree-2.jpg",
      accentColor: "#f43f5e",
    },
    {
      id: "mov_animal",
      title: "Animal",
      tagline: "Obsession leaves no survivors.",
      genre: "Crime / Action Drama",
      language: "Hindi",
      format: "Dolby Atmos",
      durationMin: 201,
      rating: "A",
      imdb: 8.0,
      releaseDate: "2026-12-02",
      director: "Sandeep Reddy Vanga",
      cast: ["Ranbir Kapoor", "Rashmika Mandanna", "Anil Kapoor", "Bobby Deol"],
      synopsis:
        "Driven by fierce devotion to his father, a turbulent heir wages an escalating war against rival crime families.",
      posterPath: "/posters/animal.jpg",
      accentColor: "#e11d48",
    },
    {
      id: "mov_pathaan",
      title: "Pathaan",
      tagline: "Exiled spy. Final mission.",
      genre: "Spy / Action",
      language: "Hindi",
      format: "IMAX 2D",
      durationMin: 146,
      rating: "UA",
      imdb: 8.1,
      releaseDate: "2026-11-30",
      director: "Siddharth Anand",
      cast: ["Shah Rukh Khan", "Deepika Padukone", "John Abraham"],
      synopsis:
        "An exiled agent races across continents to stop a rogue mercenary from unleashing a devastating bioweapon.",
      posterPath: "/posters/pathaan.jpg",
      accentColor: "#f59e0b",
    },
    {
      id: "mov_war2",
      title: "War 2",
      tagline: "Two titans. Zero mercy.",
      genre: "Action / Espionage",
      language: "Hindi",
      format: "4DX / IMAX",
      durationMin: 164,
      rating: "UA 16+",
      imdb: 8.5,
      releaseDate: "2026-12-19",
      director: "Ayan Mukerji",
      cast: ["Hrithik Roshan", "Jr NTR", "Kiara Advani"],
      synopsis:
        "Kabir faces his deadliest counterpart yet in a globe-trotting espionage showdown where loyalty shatters.",
      posterPath: "/posters/war-2.jpg",
      accentColor: "#38bdf8",
    },

    // ---------- ENGLISH (4) ----------
    {
      id: "mov_doomsday",
      title: "Avengers: Doomsday",
      tagline: "The multiverse meets its ultimate reckoning.",
      genre: "Marvel / Sci-Fi Action",
      language: "English",
      format: "IMAX 3D",
      durationMin: 168,
      rating: "UA",
      imdb: 9.2,
      releaseDate: "2026-12-18",
      director: "Anthony & Joe Russo",
      cast: ["Robert Downey Jr.", "Pedro Pascal", "Anthony Mackie", "Benedict Cumberbatch"],
      synopsis:
        "Earth's mightiest heroes and multiversal allies assemble as Doctor Doom sets a catastrophic incursion into motion.",
      posterPath: "/posters/doomsday.jpg",
      accentColor: "#4ade80",
    },
    {
      id: "mov_dpw",
      title: "Deadpool & Wolverine",
      tagline: "Come together.",
      genre: "Marvel / Action Comedy",
      language: "English",
      format: "IMAX 3D",
      durationMin: 128,
      rating: "A",
      imdb: 8.3,
      releaseDate: "2026-12-08",
      director: "Shawn Levy",
      cast: ["Ryan Reynolds", "Hugh Jackman", "Emma Corrin"],
      synopsis:
        "A reluctant Wolverine teams up with the Merc with a Mouth to rescue a dying timeline across the Void.",
      posterPath: "/posters/deadpool-wolverine.jpg",
      accentColor: "#facc15",
    },
    {
      id: "mov_dune2",
      title: "Dune: Part Two",
      tagline: "Long live the fighters.",
      genre: "Sci-Fi / Epic",
      language: "English",
      format: "IMAX Laser",
      durationMin: 166,
      rating: "UA",
      imdb: 8.8,
      releaseDate: "2026-12-06",
      director: "Denis Villeneuve",
      cast: ["Timothée Chalamet", "Zendaya", "Rebecca Ferguson"],
      synopsis:
        "Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.",
      posterPath: "/posters/dune-2.jpg",
      accentColor: "#fbbf24",
    },
    {
      id: "mov_interstellar",
      title: "Interstellar (IMAX)",
      tagline: "Mankind was born on Earth. It was never meant to die here.",
      genre: "Sci-Fi / Adventure",
      language: "English",
      format: "IMAX 70mm",
      durationMin: 169,
      rating: "UA",
      imdb: 9.0,
      releaseDate: "2026-12-12",
      director: "Christopher Nolan",
      cast: ["Matthew McConaughey", "Anne Hathaway", "Jessica Chastain"],
      synopsis:
        "A team of explorers journeys through a wormhole near Saturn in search of a new habitable home for humanity.",
      posterPath: "/posters/interstellar.jpg",
      accentColor: "#fb923c",
    },
  ];

  const theaters = [
    {
      id: "th_amb",
      name: "AMB Cinemas",
      area: "Gachibowli",
      city: "Hyderabad",
      address: "Sarath City Capital Mall",
      amenities: ["Laser Barco", "Dolby Atmos", "Recliners"],
    },
    {
      id: "th_pvr",
      name: "CinePlus Grand IMAX",
      area: "Koramangala",
      city: "Bengaluru",
      address: "Forum Nexus Mall",
      amenities: ["IMAX Laser", "Recliners", "Dolby Atmos"],
    },
    {
      id: "th_prasads",
      name: "Prasads Multiplex",
      area: "Necklace Road",
      city: "Hyderabad",
      address: "NTR Marg, Hussain Sagar",
      amenities: ["PCX Screen", "Dolby Atmos", "Food Court"],
    },
    {
      id: "th_onyx",
      name: "PVR Orion Mall",
      area: "Rajajinagar",
      city: "Bengaluru",
      address: "Brigade Gateway",
      amenities: ["4DX", "Gold Class", "Valet"],
    },
  ];

  const shows = [
    // Prime Priority Demo Shows (with live freed gold seats!)
    {
      id: "show_pushpa2_45m",
      movieId: "mov_pushpa2",
      theaterId: "th_amb",
      screenName: "Audi 1 — Barco Laser",
      startTime: new Date(now + 45 * min).toISOString(),
      basePrice: 280,
      availabilityCap: 54,
      blockedSeats: ["A1", "A10"],
      primePriorityPool: {
        D5: {
          cancelledByBookingId: "bk_seed_cancelled_1",
          cancelledAt: new Date(now - 2 * min).toISOString(),
          expiresAt: new Date(now + 45 * min).toISOString(),
          windowType: "PRIORITY_30_60",
          reason: "Cancelled 45m before showtime — Top Priority for Prime!",
        },
        D6: {
          cancelledByBookingId: "bk_seed_cancelled_1",
          cancelledAt: new Date(now - 2 * min).toISOString(),
          expiresAt: new Date(now + 45 * min).toISOString(),
          windowType: "PRIORITY_30_60",
          reason: "Cancelled 45m before showtime — Top Priority for Prime!",
        },
      },
    },
    {
      id: "show_doomsday_22m",
      movieId: "mov_doomsday",
      theaterId: "th_pvr",
      screenName: "Audi 1 — IMAX 3D",
      startTime: new Date(now + 22 * min).toISOString(),
      basePrice: 340,
      availabilityCap: 50,
      blockedSeats: ["F1", "F10"],
      primePriorityPool: {
        E4: {
          cancelledByBookingId: "bk_seed_cancelled_2",
          cancelledAt: new Date(now - 1 * min).toISOString(),
          expiresAt: new Date(now + 22 * min).toISOString(),
          windowType: "LAST_30",
          reason: "15–30m urgent release — Prime 1st Priority until T-15m!",
        },
      },
    },
    {
      id: "show_kalki_52m",
      movieId: "mov_kalki",
      theaterId: "th_prasads",
      screenName: "PCX Giant Screen",
      startTime: new Date(now + 52 * min).toISOString(),
      basePrice: 300,
      availabilityCap: 56,
      blockedSeats: ["A5", "A6"],
      primePriorityPool: {},
    },
    {
      id: "show_salaar_140m",
      movieId: "mov_salaar",
      theaterId: "th_amb",
      screenName: "Audi 3 — Atmos",
      startTime: new Date(now + 140 * min).toISOString(),
      basePrice: 250,
      availabilityCap: 60,
      blockedSeats: [],
      primePriorityPool: {},
    },
    {
      id: "show_spirit_180m",
      movieId: "mov_spirit",
      theaterId: "th_prasads",
      screenName: "Audi 2 — Dolby",
      startTime: new Date(now + 180 * min).toISOString(),
      basePrice: 270,
      availabilityCap: 60,
      blockedSeats: [],
      primePriorityPool: {},
    },
    {
      id: "show_devara_210m",
      movieId: "mov_devara",
      theaterId: "th_amb",
      screenName: "Audi 4 — 2D",
      startTime: new Date(now + 210 * min).toISOString(),
      basePrice: 230,
      availabilityCap: 60,
      blockedSeats: [],
      primePriorityPool: {},
    },
    {
      id: "show_jawan_115m",
      movieId: "mov_jawan",
      theaterId: "th_pvr",
      screenName: "Audi 2 — Atmos",
      startTime: new Date(now + 115 * min).toISOString(),
      basePrice: 260,
      availabilityCap: 56,
      blockedSeats: [],
      primePriorityPool: {},
    },
    {
      id: "show_stree2_165m",
      movieId: "mov_stree2",
      theaterId: "th_onyx",
      screenName: "Screen 3 — Luxe",
      startTime: new Date(now + 165 * min).toISOString(),
      basePrice: 210,
      availabilityCap: 60,
      blockedSeats: [],
      primePriorityPool: {},
    },
    {
      id: "show_animal_240m",
      movieId: "mov_animal",
      theaterId: "th_amb",
      screenName: "Audi 5 — Dolby",
      startTime: new Date(now + 240 * min).toISOString(),
      basePrice: 240,
      availabilityCap: 60,
      blockedSeats: [],
      primePriorityPool: {},
    },
    {
      id: "show_pathaan_260m",
      movieId: "mov_pathaan",
      theaterId: "th_onyx",
      screenName: "Screen 1 — Gold",
      startTime: new Date(now + 260 * min).toISOString(),
      basePrice: 250,
      availabilityCap: 60,
      blockedSeats: [],
      primePriorityPool: {},
    },
    {
      id: "show_war2_195m",
      movieId: "mov_war2",
      theaterId: "th_pvr",
      screenName: "Audi 4 — 4DX",
      startTime: new Date(now + 195 * min).toISOString(),
      basePrice: 290,
      availabilityCap: 52,
      blockedSeats: ["F1", "F2"],
      primePriorityPool: {},
    },
    {
      id: "show_dpw_135m",
      movieId: "mov_dpw",
      theaterId: "th_onyx",
      screenName: "Screen 2 — 3D",
      startTime: new Date(now + 135 * min).toISOString(),
      basePrice: 280,
      availabilityCap: 60,
      blockedSeats: [],
      primePriorityPool: {},
    },
    {
      id: "show_dune2_220m",
      movieId: "mov_dune2",
      theaterId: "th_pvr",
      screenName: "Audi 1 — IMAX",
      startTime: new Date(now + 220 * min).toISOString(),
      basePrice: 320,
      availabilityCap: 60,
      blockedSeats: [],
      primePriorityPool: {},
    },
    {
      id: "show_interstellar_280m",
      movieId: "mov_interstellar",
      theaterId: "th_prasads",
      screenName: "PCX 70mm Screen",
      startTime: new Date(now + 280 * min).toISOString(),
      basePrice: 310,
      availabilityCap: 60,
      blockedSeats: [],
      primePriorityPool: {},
    },
  ];

  // Pre-seeded bookings so users can immediately test cancellation & priority handoff
  const bookings = [
    {
      id: "bk_kabir_priority",
      userId: "user_kabir",
      showId: "show_kalki_52m",
      seats: ["C5", "C6"],
      baseAmount: 700,
      handlingFeeBeforeDiscount: 70,
      handlingFee: 70,
      handlingFeeDiscount: 0,
      gstRatePercent: 18,
      gstAmount: 139,
      totalPaid: 909,
      isPrimeMember: false,
      isPrimePriorityDeal: false,
      promoCode: "",
      paymentMethod: "UPI (kabir@upi)",
      paymentRef: "pay_CPSEED101",
      status: "CONFIRMED",
      cancelledAt: null,
      createdAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "bk_aarav_std",
      userId: "user_aarav",
      showId: "show_jawan_115m",
      seats: ["D3", "D4"],
      baseAmount: 620,
      handlingFeeBeforeDiscount: 70,
      handlingFee: 70,
      handlingFeeDiscount: 0,
      gstRatePercent: 18,
      gstAmount: 124,
      totalPaid: 814,
      isPrimeMember: false,
      isPrimePriorityDeal: false,
      promoCode: "",
      paymentMethod: "Card ending 4242",
      paymentRef: "pay_CPSEED102",
      status: "CONFIRMED",
      cancelledAt: null,
      createdAt: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "bk_kabir_last30",
      userId: "user_kabir",
      showId: "show_doomsday_22m",
      seats: ["D7", "D8"],
      baseAmount: 780,
      handlingFeeBeforeDiscount: 70,
      handlingFee: 70,
      handlingFeeDiscount: 0,
      gstRatePercent: 18,
      gstAmount: 153,
      totalPaid: 1003,
      isPrimeMember: false,
      isPrimePriorityDeal: false,
      promoCode: "",
      paymentMethod: "UPI (kabir@upi)",
      paymentRef: "pay_CPSEED103",
      status: "CONFIRMED",
      cancelledAt: null,
      createdAt: new Date(now - 4 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "bk_occupied_1",
      userId: "user_kabir",
      showId: "show_pushpa2_45m",
      seats: ["C4", "C5", "C6", "E5", "E6"],
      baseAmount: 1840,
      handlingFeeBeforeDiscount: 175,
      handlingFee: 175,
      handlingFeeDiscount: 0,
      gstRatePercent: 18,
      gstAmount: 363,
      totalPaid: 2378,
      isPrimeMember: false,
      isPrimePriorityDeal: false,
      promoCode: "",
      paymentMethod: "UPI",
      paymentRef: "pay_CPSEED104",
      status: "CONFIRMED",
      cancelledAt: null,
      createdAt: new Date(now - 5 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "bk_seed_cancelled_1",
      userId: "user_aarav",
      showId: "show_pushpa2_45m",
      seats: ["D5", "D6"],
      baseAmount: 660,
      handlingFeeBeforeDiscount: 70,
      handlingFee: 70,
      handlingFeeDiscount: 0,
      gstRatePercent: 18,
      gstAmount: 131,
      totalPaid: 861,
      isPrimeMember: false,
      isPrimePriorityDeal: false,
      promoCode: "",
      status: "CANCELLED",
      cancelledAt: new Date(now - 2 * min).toISOString(),
      routedToPrimePriority: true,
      cancellationWindow: "PRIORITY_30_60",
      createdAt: new Date(now - 6 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "bk_seed_cancelled_2",
      userId: "user_aarav",
      showId: "show_doomsday_22m",
      seats: ["E4"],
      baseAmount: 450,
      handlingFeeBeforeDiscount: 35,
      handlingFee: 35,
      handlingFeeDiscount: 0,
      gstRatePercent: 18,
      gstAmount: 87,
      totalPaid: 572,
      isPrimeMember: false,
      isPrimePriorityDeal: false,
      promoCode: "",
      status: "CANCELLED",
      cancelledAt: new Date(now - 1 * min).toISOString(),
      routedToPrimePriority: true,
      cancellationWindow: "LAST_30",
      createdAt: new Date(now - 6 * 60 * 60 * 1000).toISOString(),
    },
  ];

  const notifications = [
    {
      id: "ntf_seed_1",
      type: "PRIME_PRIORITY_RELEASE",
      showId: "show_pushpa2_45m",
      movieTitle: "Pushpa 2: The Rule",
      theaterName: "AMB Cinemas",
      seats: ["D5", "D6"],
      windowType: "PRIORITY_30_60",
      message:
        "PRIME 1ST PRIORITY: Seats D5, D6 for Pushpa 2: The Rule just freed (45m left)! ₹0 Handling Fee for Prime Members (opens to all at T-15m).",
      createdAt: new Date(now - 2 * min).toISOString(),
    },
    {
      id: "ntf_seed_2",
      type: "PRIME_PRIORITY_RELEASE",
      showId: "show_doomsday_22m",
      movieTitle: "Avengers: Doomsday",
      theaterName: "CinePlus Grand IMAX",
      seats: ["E4"],
      windowType: "LAST_30",
      message:
        "15–30M PRIORITY: Seat E4 for Avengers: Doomsday just released! Prime Members get top priority with ₹0 Handling Fee until T-15m.",
      createdAt: new Date(now - 1 * min).toISOString(),
    },
  ];

  const settings = {
    standardHandlingFeePerSeat: 35,
    commonUserFeeReductionPerSeat: 0,
    primeRegularHandlingFeePerSeat: 0,
    gstRatePercent: 18,
    primePlanPriceInr: 200,
    selfCancelCutoffMins: 30,
    primeToGeneralHandoffMins: 15,
    primePriorityWindowStartMins: 60,
  };

  return { users, movies, theaters, shows, bookings, notifications, settings };
}

class Store {
  constructor() {
    this.data = null;
    this.load();
  }

  load() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_PATH)) {
      try {
        const raw = fs.readFileSync(STORE_PATH, "utf-8");
        this.data = JSON.parse(raw);
        this.refreshStaleScheduleIfNeeded();
        return;
      } catch (err) {
        console.warn("Failed to parse store.json, regenerating seed data:", err.message);
      }
    }
    this.data = buildInitialData();
    this.save();
  }

  /**
   * Keeps the app healthy across days: if every show in store.json has already passed,
   * automatically roll showtimes forward to fresh upcoming slots while preserving custom
   * movies, theaters/places, users, and bookings.
   */
  refreshStaleScheduleIfNeeded() {
    if (!this.data || !Array.isArray(this.data.shows) || this.data.shows.length === 0) return false;
    const now = Date.now();
    const min = 60 * 1000;
    const hasFutureShow = this.data.shows.some((s) => new Date(s.startTime).getTime() > now + 5 * min);
    if (hasFutureShow) return false;

    const defaultOffsets = {
      show_pushpa2_45m: 45,
      show_doomsday_22m: 22,
      show_kalki_52m: 52,
      show_salaar_140m: 140,
      show_spirit_180m: 180,
      show_devara_210m: 210,
      show_jawan_115m: 115,
      show_stree2_165m: 165,
      show_animal_240m: 240,
      show_pathaan_260m: 260,
      show_war2_195m: 195,
      show_dpw_135m: 135,
      show_dune2_220m: 220,
      show_interstellar_280m: 280,
    };

    this.data.shows.forEach((show, idx) => {
      const offsetMins = defaultOffsets[show.id] ?? 90 + idx * 25;
      const newStartIso = new Date(now + offsetMins * min).toISOString();
      show.startTime = newStartIso;
      if (show.primePriorityPool && typeof show.primePriorityPool === "object") {
        Object.values(show.primePriorityPool).forEach((entry) => {
          entry.expiresAt = newStartIso;
          entry.cancelledAt = new Date(now - 2 * min).toISOString();
        });
      }
    });

    // Re-seed priority demo seats on flagship shows if unbooked & pool was cleared
    const pushpaShow = this.data.shows.find((s) => s.id === "show_pushpa2_45m");
    if (pushpaShow) {
      const booked = new Set(this.getShowBookedSeats(pushpaShow.id));
      pushpaShow.primePriorityPool = pushpaShow.primePriorityPool || {};
      ["D5", "D6"].forEach((seat) => {
        if (!booked.has(seat) && !pushpaShow.primePriorityPool[seat]) {
          pushpaShow.primePriorityPool[seat] = {
            cancelledByBookingId: "bk_seed_cancelled_1",
            cancelledAt: new Date(now - 2 * min).toISOString(),
            expiresAt: pushpaShow.startTime,
            windowType: "PRIORITY_30_60",
            reason: "Cancelled 45m before showtime — Top Priority for Prime!",
          };
        }
      });
    }

    const doomsdayShow = this.data.shows.find((s) => s.id === "show_doomsday_22m");
    if (doomsdayShow) {
      const booked = new Set(this.getShowBookedSeats(doomsdayShow.id));
      doomsdayShow.primePriorityPool = doomsdayShow.primePriorityPool || {};
      if (!booked.has("E4") && !doomsdayShow.primePriorityPool.E4) {
        doomsdayShow.primePriorityPool.E4 = {
          cancelledByBookingId: "bk_seed_cancelled_2",
          cancelledAt: new Date(now - 1 * min).toISOString(),
          expiresAt: doomsdayShow.startTime,
          windowType: "LAST_30",
          reason: "15–30m urgent release — Prime 1st Priority until T-15m!",
        };
      }
    }

    // Keep demo Prime subscriber active across days
    const priya = (this.data.users || []).find((u) => u.id === "user_priya");
    if (priya?.subscription && priya.subscription.status === "ACTIVE") {
      if (new Date(priya.subscription.currentPeriodEnd).getTime() <= now) {
        priya.subscription.currentPeriodEnd = new Date(now + 27 * 24 * 60 * 60 * 1000).toISOString();
      }
    }

    this.save();
    console.log("[CinePlus] Auto-refreshed expired showtimes for today (custom data preserved).");
    return true;
  }

  save() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), "utf-8");
    fs.renameSync(tmpPath, STORE_PATH);
  }

  resetDemoData() {
    this.data = buildInitialData();
    this.save();
    return this.data;
  }

  sanitizeUser(user) {
    if (!user) return null;
    const { passwordHash, ...safe } = user;
    const now = Date.now();
    const isPrime = Boolean(
      safe.subscription &&
        safe.subscription.status === "ACTIVE" &&
        new Date(safe.subscription.currentPeriodEnd).getTime() > now
    );
    return { ...safe, isPrime };
  }

  getShowBookedSeats(showId) {
    const confirmed = this.data.bookings.filter(
      (b) => b.showId === showId && b.status === "CONFIRMED"
    );
    const set = new Set();
    confirmed.forEach((b) => b.seats.forEach((s) => set.add(s)));
    return [...set];
  }

  cleanupExpiredPrioritySeats(show) {
    const now = Date.now();
    let changed = false;
    if (!show.primePriorityPool) show.primePriorityPool = {};
    for (const [seatId, info] of Object.entries(show.primePriorityPool)) {
      if (new Date(show.startTime).getTime() <= now || (info.expiresAt && new Date(info.expiresAt).getTime() <= now)) {
        delete show.primePriorityPool[seatId];
        changed = true;
      }
    }
    if (changed) this.save();
  }

  computeShowAvailability(show, lockedSeatsMap = {}) {
    this.cleanupExpiredPrioritySeats(show);
    const bookedSeats = this.getShowBookedSeats(show.id);
    const blockedSeats = [...new Set(show.blockedSeats || [])];
    const totalSeats = ALL_SEATS.length;
    const unavailableStatic = new Set([...bookedSeats, ...blockedSeats]);
    const rawOpenSeats = totalSeats - unavailableStatic.size;

    const cap = Math.max(0, Math.min(totalSeats, Number(show.availabilityCap ?? totalSeats)));
    const maxBookableByCap = Math.max(0, cap - bookedSeats.length);
    const availableCount = Math.max(0, Math.min(rawOpenSeats, maxBookableByCap));
    const heldByCapCount = Math.max(0, rawOpenSeats - availableCount);
    const isCapRestricted = cap < totalSeats;

    const lockedEntries = Object.entries(lockedSeatsMap).map(([seatId, lock]) => ({
      seatId,
      userId: lock.userId,
      expiresAt: lock.expiresAt,
    }));

    return {
      totalSeats,
      bookedSeats,
      blockedSeats,
      availabilityCap: cap,
      availableCount,
      heldByCapCount,
      isCapRestricted,
      primePriorityPool: show.primePriorityPool || {},
      prioritySeatCount: Object.keys(show.primePriorityPool || {}).length,
      lockedSeats: lockedEntries,
    };
  }
}

export const store = new Store();
