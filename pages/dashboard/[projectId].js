import { useRouter } from "next/router";
import { useEffect, useMemo, useState } from "react";
import { auth, db } from "../../lib/firebase";
import {
  collection,
  query,
  where,
  getDocs,
  orderBy
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";

export default function ProjectDashboard() {
  const router = useRouter();
  const { projectId } = router.query;

  const [files, setFiles] = useState([]);
  const [viewMonth, setViewMonth] = useState("all");
  const [isAdmin, setIsAdmin] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(null);

  const [touchStartX, setTouchStartX] = useState(0);
  const [touchEndX, setTouchEndX] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) return router.push("/");

      const q = query(
        collection(db, "users"),
        where("email", "==", user.email)
      );

      const snap = await getDocs(q);

      if (snap.empty) return router.push("/");

      const userData = snap.docs[0].data();

      if (userData.role === "admin") {
        setIsAdmin(true);
        return;
      }

      if (userData.projectId !== projectId) {
        return router.push(`/dashboard/${userData.projectId}`);
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!projectId) return;

    const fetchData = async () => {
      setLoading(true);

      // Fetch all daily-updates for the project (no date filtering)
      const updatesQuery = query(
        collection(db, "updates"),
        where("projectId", "==", projectId),
        where("category", "==", "daily-updates"),
        orderBy("createdAt", "desc")
      );

      const updatesSnap = await getDocs(updatesQuery);

      const updateData = updatesSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

      setFiles(updateData);
      setLoading(false);
    };

    fetchData();
  }, [projectId]);

  const logout = () => {
    router.push("/login");
  };

  const next = () => {
    setSelectedIndex((prev) =>
      prev === filesToShow.length - 1 ? prev : prev + 1
    );
  };

  const prev = () => {
    setSelectedIndex((prev) =>
      prev === 0 ? prev : prev - 1
    );
  };

  const getFileMonthValue = (file) => {
    if (file.showOnDate) {
      return file.showOnDate.slice(0, 7);
    }

    if (file.createdAt) {
      return new Date(file.createdAt.seconds * 1000)
        .toISOString()
        .slice(0, 7);
    }

    return null;
  };

  const groupFiles = (inputFiles = files) => {
    const monthGroups = {};

    inputFiles.forEach((file) => {
      const displayDate = file.showOnDate
        ? new Date(`${file.showOnDate}T00:00:00`)
        : new Date(file.createdAt.seconds * 1000);

      if (!displayDate) return;

      const monthKey = displayDate.toLocaleString("default", {
        month: "long",
        year: "numeric",
      });

      const dayKey = displayDate.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
      });

      if (!monthGroups[monthKey]) {
        monthGroups[monthKey] = {};
      }

      if (!monthGroups[monthKey][dayKey]) {
        monthGroups[monthKey][dayKey] = [];
      }

      monthGroups[monthKey][dayKey].push(file);
    });

    return monthGroups;
  };

  const monthOptions = useMemo(() => {
    const months = new Map();

    files.forEach((file) => {
      const monthValue = getFileMonthValue(file);
      if (!monthValue) return;

      const monthLabel = new Date(`${monthValue}-01T00:00:00`).toLocaleString("default", {
        month: "long",
        year: "numeric",
      });

      months.set(monthValue, monthLabel);
    });

    return Array.from(months.entries()).sort(([a], [b]) => (a < b ? 1 : -1));
  }, [files]);

  const filesToShow = files.filter((file) => {
    const monthValue = getFileMonthValue(file);
    return viewMonth === "all" || monthValue === viewMonth;
  });

  const groupedFiles = groupFiles(filesToShow);

  const isFirst = selectedIndex === 0;
  const isLast = selectedIndex === filesToShow.length - 1;

  // 👉 Swipe handlers
  const handleTouchStart = (e) => {
    setTouchStartX(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e) => {
    setTouchEndX(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    const distance = touchStartX - touchEndX;
    const minSwipeDistance = 50;

    if (distance > minSwipeDistance && !isLast) next();
    else if (distance < -minSwipeDistance && !isFirst) prev();
  };

  return (
    <div className="dashboard">

      {/* HEADER */}
      <div className="header">
        <div className="brand">
          <div className="logo-wrapper">
            <img src="/logo-sp.jpeg" className="logo-img" />
          </div>
          <span className="brand-title">SP Portal</span>
        </div>

        <div className="actions">
          {isAdmin && (
            <button
              className="btn-outline"
              onClick={() => router.push("/dashboard-selector")}
            >
              Back to Projects
            </button>
          )}

          <button
            className="btn-outline"
            onClick={() =>
              router.push(`/project-details/${projectId}`)
            }
          >
            Project Details
          </button>

          {/* Payments button removed */}

          <button className="btn-outline" onClick={logout}>
            Logout
          </button>
        </div>
      </div>

<div className="dashboard-header-row">
        <h2 className="title">{projectId} Updates</h2>

        <div className="dashboard-filter-row">
          <select value={viewMonth} onChange={(e) => setViewMonth(e.target.value)}>
            <option value="all">All months</option>
            {monthOptions.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <button
            className="btn-outline"
            onClick={() => setViewMonth("all")}
          >
            Reset month
          </button>
        </div>

        {viewMonth !== "all" && (
          <div className="filter-status">
            <span>Month = {monthOptions.find(([value]) => value === viewMonth)?.[1] || viewMonth}</span>
          </div>
        )}
      </div>

      {loading && (
        <div className="dashboard-grid">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="skeleton-card" />
          ))}
        </div>
      )}

      {Object.entries(groupedFiles).map(([month, days]) => (
        <div key={month}>

          {/* 🔥 MONTH HEADER */}
          <div className="sticky-header">
            {month}
          </div>

          {/* 🔥 DAYS */}
          {Object.entries(days).map(([day, items]) => (
            <div key={day}>

              {/* 🔥 DATE LABEL */}
              <div className="date-divider">
                {day}
              </div>

              <div className="grid">
                {items.map((item) => {
                  const index = filesToShow.indexOf(item);
                  const isVideo = item.fileUrl?.includes(".mp4");

                  return (
                    <div
                      key={item.id}
                      className="card"
                      onClick={() => setSelectedIndex(index)}
                    >
                      {isVideo ? (
                        <video src={item.fileUrl} />
                      ) : (
                        <img
                          src={item.fileUrl}
                          loading="lazy"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

            </div>
          ))}
        </div>
      ))}

      {!loading && filesToShow.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon">📁</div>
          <h3>No updates match the selected filters</h3>
          <p>Choose a different month or date, or reset to show all uploads.</p>
        </div>
      )}

      {/* MODAL (UNCHANGED) */}
      {selectedIndex !== null && filesToShow[selectedIndex] && (
        <div
          className="modal"
          onClick={() => setSelectedIndex(null)}
        >
          <div
            className="modal-content gallery"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            {!isFirst && (
              <button className="nav left" onClick={prev}>‹</button>
            )}

            {filesToShow[selectedIndex]?.fileUrl?.includes(".mp4") ? (
              <video src={filesToShow[selectedIndex]?.fileUrl} controls autoPlay />
            ) : (
              <img src={filesToShow[selectedIndex]?.fileUrl} />
            )}

            {!isLast && (
              <button className="nav right" onClick={next}>›</button>
            )}

            <button
              className="close-btn"
              onClick={() => setSelectedIndex(null)}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}