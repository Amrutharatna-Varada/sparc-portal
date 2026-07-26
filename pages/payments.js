import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { db, auth } from "../lib/firebase";
import {
    collection,
    getDocs,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    query,
    where,
} from "firebase/firestore";
import { signOut, onAuthStateChanged } from "firebase/auth";

export default function Payments() {
    const router = useRouter();

    const [projects, setProjects] = useState([]);
    const [selectedProject, setSelectedProject] = useState("");

    const [budget, setBudget] = useState("");
    const [budgetProjectId, setBudgetProjectId] = useState("");
    const [payments, setPayments] = useState([]);

    const [milestone, setMilestone] = useState("");
    const [amount, setAmount] = useState("");
    const [paymentDate, setPaymentDate] = useState("");
    const [paymentMode, setPaymentMode] = useState("Bank Transfer");
    const [referenceNo, setReferenceNo] = useState("");
    const [remarks, setRemarks] = useState("");
    const [editingId, setEditingId] = useState(null);
    const [isAdmin, setIsAdmin] = useState(false);
    const [visiblePaymentCount, setVisiblePaymentCount] = useState(6);

    const routeProject = typeof router.query.project === "string" ? router.query.project : "";
    const activeProject = selectedProject || routeProject;
    const activeProjectData = projects.find((project) => project.id === activeProject);
    const displayedBudget = budgetProjectId === activeProject ? budget : (activeProjectData?.budget || 0);

    async function fetchProjects() {
        const snap = await getDocs(collection(db, "projects"));
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setProjects(data);
    }

    async function fetchPayments(projectId = activeProject) {
        const snap = await getDocs(collection(db, "payments"));
        const data = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .filter((p) => p.projectId === projectId);
        setPayments(data);
    }

    useEffect(() => {
        const unsub = onAuthStateChanged(auth, async (user) => {
            if (!user) {
                router.push("/login");
                return;
            }

            const userQuery = query(collection(db, "users"), where("email", "==", user.email));
            const snap = await getDocs(userQuery);

            if (snap.empty) {
                router.push("/login");
                return;
            }

            const userData = snap.docs[0].data();

            if (userData.role !== "admin") {
                const targetProject = userData.projectId;
                if (targetProject) {
                    router.replace(`/dashboard/${targetProject}`);
                } else {
                    router.replace("/dashboard-selector");
                }
                return;
            }

            setIsAdmin(true);
            fetchProjects();
        });

        return () => unsub();
    }, [router]);

    useEffect(() => {
        if (!activeProject) return;
        const loadPayments = async () => {
            const snap = await getDocs(collection(db, "payments"));
            const data = snap.docs
                .map((d) => ({ id: d.id, ...d.data() }))
                .filter((payment) => payment.projectId === activeProject);
            setPayments(data);
        };

        loadPayments();
    }, [activeProject]);

    const saveBudget = async () => {
        await updateDoc(doc(db, "projects", activeProject), {
            budget: Number(displayedBudget),
        });
        setBudget(displayedBudget);
        setBudgetProjectId(activeProject);
        alert("Budget Updated");
    };

    const resetForm = () => {
        setEditingId(null);
        setMilestone("");
        setAmount("");
        setPaymentDate("");
        setPaymentMode("Bank Transfer");
        setReferenceNo("");
        setRemarks("");
    };

    const savePayment = async () => {
        const payload = {
            projectId: activeProject,
            milestone,
            amountPaid: Number(amount),
            paymentDate,
            paymentMode,
            referenceNo,
            remarks,
            createdAt: new Date(),
        };

        if (editingId) {
            await updateDoc(doc(db, "payments", editingId), payload);
        } else {
            await addDoc(collection(db, "payments"), payload);
        }

        resetForm();
        fetchPayments();
    };

    const editPayment = (p) => {
        setEditingId(p.id);
        setMilestone(p.milestone || "");
        setAmount(p.amountPaid || "");
        setPaymentDate(p.paymentDate || "");
        setPaymentMode(p.paymentMode || "Bank Transfer");
        setReferenceNo(p.referenceNo || "");
        setRemarks(p.remarks || "");
    };

    const deletePayment = async (id) => {
        await deleteDoc(doc(db, "payments", id));
        fetchPayments();
    };

    const totalPaid = payments.reduce((sum, p) => sum + Number(p.amountPaid || 0), 0);
    const pending = Number(displayedBudget || 0) - totalPaid;
    const progress = displayedBudget > 0 ? (totalPaid / displayedBudget) * 100 : 0;
    const visiblePayments = payments.slice(0, visiblePaymentCount);

    const logout = async () => {
        await signOut(auth);
        router.push("/login");
    };

    return (
        <div className="payments-page">
            <div className="header">
                <div className="brand">
                    <div className="logo-wrapper">
                        <img src="/logo-sp.jpeg" className="logo-img" alt="SP Portal" />
                    </div>
                    <span className="brand-title">SP Portal</span>
                </div>

                <div className="header-actions">
                    {isAdmin && (
                        <button className="btn" onClick={() => router.push("/admin")}>
                            Back to Admin Home
                        </button>
                    )}
                    <button className="btn" onClick={logout}>
                        Logout
                    </button>
                </div>
            </div>

            <section className="payments-intro">
                <p className="eyebrow">Project finance</p>
                <h1>Payment management</h1>
                <p>Track budgets, record payments, and keep every project&apos;s balance up to date.</p>
            </section>

            <section className="top-row" aria-label="Project selection and budget">
                <div className="project-card dashboard-card">
                    <div className="project-card-heading">
                        <label className="select-label" htmlFor="project-select">Current project</label>
                        <h2>Choose a project</h2>
                        <p className="project-card-note">Select a project to view payments, budget status, and edit records.</p>
                    </div>
                    <select
                        id="project-select"
                        className="project-select"
                        value={activeProject}
                        onChange={(e) => {
                            setSelectedProject(e.target.value);
                            setVisiblePaymentCount(6);
                        }}
                    >
                        <option value="">Choose project</option>
                        {projects.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.id}
                            </option>
                        ))}
                    </select>
                </div>

                {activeProject && (
                    <div className="budget-card dashboard-card">
                        <div>
                            <p className="eyebrow">Project budget</p>
                            <h3>Set the budget</h3>
                            <p className="panel-note">Update the selected project&apos;s total budget.</p>
                        </div>
                        <div className="budget-input-wrap">
                            <span aria-hidden="true">{"\u20B9"}</span>
                            <input
                                type="number"
                                min="0"
                                value={displayedBudget}
                                onChange={(e) => {
                                    setBudget(e.target.value);
                                    setBudgetProjectId(activeProject);
                                }}
                                placeholder="Enter project budget"
                            />
                        </div>
                        <button className="btn-primary" onClick={saveBudget}>Save budget</button>
                    </div>
                )}
            </section>

            {activeProject ? (
                <>
                    <div className="summary-grid">
                        <div className="stat-card">
                            <div className="stat-card-top"><h4>Total budget</h4><span>01</span></div>
                            <p>₹{Number(displayedBudget).toLocaleString()}</p>
                        </div>
                        <div className="stat-card">
                            <div className="stat-card-top"><h4>Paid so far</h4><span>02</span></div>
                            <p>₹{Number(totalPaid).toLocaleString()}</p>
                        </div>
                        <div className="stat-card">
                            <div className="stat-card-top"><h4>Remaining</h4><span>03</span></div>
                            <p>₹{Number(pending).toLocaleString()}</p>
                        </div>
                    </div>

                    <section className="budget-progress-card">
                        <div className="progress-card-heading">
                            <div>
                                <p className="eyebrow">Budget health</p>
                                <h2>Project spend</h2>
                            </div>
                            <strong>{Math.round(progress)}%</strong>
                        </div>
                    <div className="progress-track">
                        <div className="progress-bar">
                            <div className="progress-fill" style={{ width: `${Math.min(progress, 100)}%` }} />
                        </div>
                        <span>{Math.round(progress)}% of budget used</span>
                    </div>
                    </section>

                    <div className="payment-form-row">
                        <div className="panel-card">
                            <div className="payment-form-heading">
                                <div>
                                    <p className="eyebrow">Payment entry</p>
                                    <h3>{editingId ? "Edit payment" : "Add a payment"}</h3>
                                    <p className="panel-note">Record the amount, date, and reference for this project.</p>
                                </div>
                                <div className="balance-pill">
                                    <span>Remaining</span>
                                    <strong>{"\u20B9"}{Number(pending).toLocaleString()}</strong>
                                </div>
                            </div>

                            <form
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    savePayment();
                                }}
                            >
                                <div className="form-grid">
                                    <label className="payment-field">
                                        <span>Milestone</span>
                                        <input
                                            placeholder="e.g. Foundation work"
                                            value={milestone}
                                            onChange={(e) => setMilestone(e.target.value)}
                                            required
                                        />
                                    </label>
                                    <label className="payment-field">
                                        <span>Amount paid</span>
                                        <div className="amount-input">
                                            <span aria-hidden="true">{"\u20B9"}</span>
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                placeholder="0.00"
                                                value={amount}
                                                onChange={(e) => setAmount(e.target.value)}
                                                required
                                            />
                                        </div>
                                    </label>
                                    <label className="payment-field">
                                        <span>Payment date</span>
                                        <input
                                            type="date"
                                            value={paymentDate}
                                            onChange={(e) => setPaymentDate(e.target.value)}
                                            required
                                        />
                                    </label>
                                    <label className="payment-field">
                                        <span>Payment method</span>
                                        <select
                                            value={paymentMode}
                                            onChange={(e) => setPaymentMode(e.target.value)}
                                        >
                                            <option>Bank Transfer</option>
                                            <option>UPI</option>
                                            <option>Cheque</option>
                                            <option>Cash</option>
                                        </select>
                                    </label>
                                    <label className="payment-field payment-field-wide">
                                        <span>Reference number <em>Optional</em></span>
                                        <input
                                            placeholder="Transaction or cheque number"
                                            value={referenceNo}
                                            onChange={(e) => setReferenceNo(e.target.value)}
                                        />
                                    </label>
                                    <label className="payment-field payment-field-wide">
                                        <span>Remarks <em>Optional</em></span>
                                        <textarea
                                            placeholder="Add a note about this payment"
                                            value={remarks}
                                            onChange={(e) => setRemarks(e.target.value)}
                                            rows="3"
                                        />
                                    </label>
                                </div>
                                <div className="payment-form-actions">
                                    <button className="btn-primary" type="submit">
                                        {editingId ? "Save changes" : "Add payment"}
                                    </button>
                                    {editingId && (
                                        <button className="btn-outline" type="button" onClick={resetForm}>
                                            Cancel editing
                                        </button>
                                    )}
                                </div>
                            </form>
                        </div>
                    </div>

                    <div className="payment-list">
                        <div className="payment-list-header">
                            <div>
                                <p className="eyebrow">Payment history</p>
                                <h2>Recent payments</h2>
                            </div>
                            <span>{payments.length} record{payments.length === 1 ? "" : "s"}</span>
                        </div>
                        {payments.length > 0 ? (
                            <>
                            <div className="details-grid">
                                {visiblePayments.map((p) => (
                                    <div key={p.id} className="details-card">
                                        <div className="card-top">
                                            <h4>{p.milestone || "Untitled payment"}</h4>
                                            <span className="payment-date">
                                                {typeof p.paymentDate === "string"
                                                    ? p.paymentDate
                                                    : p.paymentDate?.seconds
                                                        ? new Date(p.paymentDate.seconds * 1000).toLocaleDateString()
                                                        : "No date"}
                                            </span>
                                        </div>
                                        <p className="payment-amount">₹{Number(p.amountPaid).toLocaleString()}</p>
                                        <div className="payment-card-meta">
                                            <p className="payment-mode">{p.paymentMode || "Bank Transfer"}</p>
                                            {p.referenceNo && <p className="payment-reference">Ref: {p.referenceNo}</p>}
                                        </div>
                                        <div className="details-actions">
                                            <button className="btn-outline" onClick={() => editPayment(p)}>
                                                Edit
                                            </button>
                                            <button className="btn-outline btn-danger" onClick={() => deletePayment(p.id)}>
                                                Delete
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            {payments.length > visiblePaymentCount && (
                                <div className="payment-list-more">
                                    <p>Showing {visiblePayments.length} of {payments.length} payments</p>
                                    <button
                                        className="btn-outline"
                                        type="button"
                                        onClick={() => setVisiblePaymentCount((count) => count + 6)}
                                    >
                                        Load 6 more
                                    </button>
                                </div>
                            )}
                            </>
                        ) : (
                            <div className="empty-state">No payments recorded for this project yet.</div>
                        )}
                    </div>
                </>
            ) : null}
        </div>
    );
}
