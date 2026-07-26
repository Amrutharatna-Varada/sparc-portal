import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { db, auth } from "../../lib/firebase";
import {
  collection,
  query,
  where,
  getDocs,
  orderBy,
  getDoc,
  doc,
} from "firebase/firestore";
import { signOut } from "firebase/auth";

export default function ProjectDetails() {
  const router = useRouter();
  const { projectId } = router.query;

  const [files, setFiles] = useState([]);
  const [payments, setPayments] = useState([]);
  const [projectBudget, setProjectBudget] = useState(0);
  const [view, setView] = useState("root"); // root | drawings | folder | agreement | payments
  const [selectedFolder, setSelectedFolder] = useState(null);

  useEffect(() => {
    if (!projectId) return;
    fetchFiles();
    fetchPayments();
    fetchProject();
  }, [projectId]);

  const fetchFiles = async () => {
    const q = query(
      collection(db, "updates"),
      where("projectId", "==", projectId),
      where("category", "==", "project-details"),
      orderBy("createdAt", "desc")
    );

    const snap = await getDocs(q);
    setFiles(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  };

  const fetchPayments = async () => {
    const paymentsQuery = query(
      collection(db, "payments"),
      where("projectId", "==", projectId)
    );

    const paymentsSnap = await getDocs(paymentsQuery);
    const paymentData = paymentsSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => {
        const dateA = a.paymentDate?.seconds
          ? a.paymentDate.seconds * 1000
          : new Date(a.paymentDate || "").getTime();
        const dateB = b.paymentDate?.seconds
          ? b.paymentDate.seconds * 1000
          : new Date(b.paymentDate || "").getTime();
        return dateB - dateA;
      });

    setPayments(paymentData);
  };

  const fetchProject = async () => {
    const projectDoc = await getDoc(doc(db, "projects", projectId));
    if (projectDoc.exists()) {
      setProjectBudget(projectDoc.data().budget || 0);
    } else {
      setProjectBudget(0);
    }
  };

  const logout = () => {
    signOut(auth)
    router.push("/login");
  };

  // 🔥 FILTER DATA
  const agreementFiles = files.filter(f => f.mainCategory === "agreement");
  const drawings = files.filter(f => f.mainCategory === "drawings");

  const grouped = {};
  drawings.forEach(f => {
    if (!grouped[f.subCategory]) grouped[f.subCategory] = [];
    grouped[f.subCategory].push(f);
  });

  let currentFiles = [];
  if (view === "agreement") currentFiles = agreementFiles;
  if (view === "folder") currentFiles = grouped[selectedFolder] || [];

  // 🔥 FORMAT LABEL
  const formatLabel = (text) => {
    return text
      ?.replace("-", " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  };

  // 🔥 BREADCRUMB LOGIC
  const getBreadcrumb = () => {
    const items = [
      { label: "Project Details", action: () => {
        setView("root");
        setSelectedFolder(null);
      }}
    ];

    if (view === "drawings") {
      items.push({
        label: "Drawings",
        action: () => setView("drawings")
      });
    }

    if (view === "folder") {
      items.push({
        label: "Drawings",
        action: () => setView("drawings")
      });

      items.push({
        label: formatLabel(selectedFolder),
        action: null
      });
    }

    if (view === "agreement") {
      items.push({
        label: "Agreement",
        action: null
      });
    }

    if (view === "payments") {
      items.push({
        label: "Payments",
        action: null
      });
    }

    return items;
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

        <div className="header-actions">
          <button onClick={() => router.back()} className="btn">
            Back to Updates
          </button>

          <button onClick={logout} className="btn">
            Logout
          </button>
        </div>
      </div>

      {/* TITLE */}
      <h2 className="title">{projectId} Details</h2>

      {/* 🔥 BREADCRUMB */}
      <div className="breadcrumb">
        {getBreadcrumb().map((item, index) => (
          <span key={index}>
            <span
              className="crumb"
              onClick={item.action}
              style={{
                cursor: item.action ? "pointer" : "default",
                opacity: item.action ? 0.8 : 1
              }}
            >
              {item.label}
            </span>

            {index < getBreadcrumb().length - 1 && (
              <span className="separator"> / </span>
            )}
          </span>
        ))}
      </div>

      {/* ROOT */}
      {view === "root" && (
        <div className="details-grid">

          <div className="details-card" onClick={() => setView("agreement")}>
            📄 Agreement
          </div>

          <div className="details-card" onClick={() => setView("drawings")}>
            📁 Drawings
          </div>

          <div className="details-card" onClick={() => setView("payments")}>
            💰 Payments
          </div>

        </div>
      )}

      {/* PAYMENT DETAILS */}
      {view === "payments" && (
        <div>
          <div className="summary-grid">
            <div className="details-card">
              <h4>Total Paid</h4>
              <p>₹{payments.reduce((sum, payment) => sum + Number(payment.amountPaid || 0), 0).toLocaleString()}</p>
            </div>
            <div className="details-card">
              <h4>Payments</h4>
              <p>{payments.length}</p>
            </div>
            <div className="details-card">
              <h4>Budget</h4>
              <p>₹{Number(projectBudget).toLocaleString()}</p>
            </div>
          </div>

          <div className="payment-list">
            {payments.length > 0 ? (
              <div className="details-grid">
                {payments.map((payment) => (
                  <div key={payment.id} className="details-card">
                    <div className="card-top">
                      <h4>{payment.milestone || "Payment"}</h4>
                      <span className="payment-date">
                        {typeof payment.paymentDate === "string"
                          ? payment.paymentDate
                          : payment.paymentDate?.seconds
                            ? new Date(payment.paymentDate.seconds * 1000).toLocaleDateString()
                            : "No date"}
                      </span>
                    </div>
                    <p className="payment-amount">₹{Number(payment.amountPaid || 0).toLocaleString()}</p>
                    <p className="payment-mode">{payment.paymentMode || "Bank Transfer"}</p>
                    <p style={{ color: "#94a3b8", marginTop: "10px" }}>{payment.referenceNo || "No reference"}</p>
                    {payment.remarks && <p style={{ color: "#94a3b8", marginTop: "8px" }}>{payment.remarks}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                Payments will appear here once the admin records them.
              </div>
            )}
          </div>
        </div>
      )}

      {/* DRAWINGS */}
      {view === "drawings" && (
        <div className="details-grid">

          {Object.keys(grouped).map(folder => (
            <div
              key={folder}
              className="details-card"
              onClick={() => {
                setSelectedFolder(folder);
                setView("folder");
              }}
            >
              📁 {formatLabel(folder)}
            </div>
          ))}

        </div>
      )}

      {/* FILE VIEW */}
      {(view === "agreement" || view === "folder") && (
        <div className="details-grid">

          {currentFiles.length === 0 && (
            <p style={{ color: "#aaa" }}>No files available</p>
          )}

          {currentFiles.map(file => (
            <div key={file.id} className="details-card">

              {file.fileType?.includes("image") ? (
                <img
                  src={file.fileUrl}
                  className="details-img"
                  onClick={() => window.open(file.fileUrl)}
                />
              ) : (
                <div className="pdf-card">
                  <div className="pdf-icon">📄</div>
                  <div className="pdf-name">{file.fileName}</div>

                  <div className="pdf-actions">
                    <a href={file.fileUrl} target="_blank" className="btn">
                      View
                    </a>
                  </div>
                </div>
              )}

            </div>
          ))}

        </div>
      )}
    </div>
  );
}