"""Canonical iACADEMY subjects, campus rooms, modalities, and cohort curricula."""

from dataclasses import dataclass
from typing import Dict, List, Tuple


@dataclass(frozen=True)
class SubjectSpec:
    code: str
    description: str
    units: int
    modality: str


@dataclass(frozen=True)
class RoomSpec:
    code: str
    modality: str


MODALITIES: List[str] = [
    "Lecture",
    "Laboratory",
    "Fashion Studio",
    "PE Classroom",
    "Gym",
]

# Exact iACADEMY campus rooms partitioned by room type/modality:
# - Unlabelled floors 6/7/8 rooms -> Lecture
# - Whole 10th floor (1002-1013), MPSD Lab 1/2, split Sound Labs (615-617), and 7thPhoto Room -> Laboratory
# - 7th Fash 1 & 2 -> Fashion Studio (dedicated modality)
# - LP-PE1 -> PE Classroom; Gymnasium (Lower Penthouse) -> Gym
IACADEMY_ROOMS: List[RoomSpec] = [
    RoomSpec("Room 601", "Lecture"),
    RoomSpec("Room 602", "Lecture"),
    RoomSpec("Room 603", "Lecture"),
    RoomSpec("Room 604", "Lecture"),
    RoomSpec("Room 605", "Lecture"),
    RoomSpec("Room 606", "Lecture"),
    RoomSpec("Room 607", "Lecture"),
    RoomSpec("Room 608", "Lecture"),
    RoomSpec("Room 610", "Lecture"),
    RoomSpec("Room 613", "Lecture"),
    RoomSpec("Room 704", "Lecture"),
    RoomSpec("Room 803", "Lecture"),
    RoomSpec("Room 1002", "Laboratory"),
    RoomSpec("Room 1003", "Laboratory"),
    RoomSpec("Room 1004", "Laboratory"),
    RoomSpec("Room 1005", "Laboratory"),
    RoomSpec("Room 1006", "Laboratory"),
    RoomSpec("Room 1008", "Laboratory"),
    RoomSpec("Room 1009", "Laboratory"),
    RoomSpec("Room 1010", "Laboratory"),
    RoomSpec("Room 1011", "Laboratory"),
    RoomSpec("Room 1012", "Laboratory"),
    RoomSpec("Room 1013", "Laboratory"),
    RoomSpec("MPSD Lab 1 (Room 611)", "Laboratory"),
    RoomSpec("MPSD Lab 2 (Room 612)", "Laboratory"),
    RoomSpec("Sound Lab (Room 615)", "Laboratory"),
    RoomSpec("Sound Lab (Room 616)", "Laboratory"),
    RoomSpec("Sound Lab (Room 617)", "Laboratory"),
    RoomSpec("7thPhoto Room", "Laboratory"),
    RoomSpec("7th Fash 1", "Fashion Studio"),
    RoomSpec("7th Fash 2", "Fashion Studio"),
    RoomSpec("LP-PE1", "PE Classroom"),
    RoomSpec("Gymnasium (Lower Penthouse)", "Gym"),
]

# Canonical deduplicated iACADEMY course list (160 unique courses):
# Duplicate spelling pairs merged per user guidance:
#   - ARTAPRE -> ARTAPPRE
#   - NSTP0002 -> NSTP002
#   - BDESKPUB -> DESKPUB1
IACADEMY_SUBJECTS: List[SubjectSpec] = [
    SubjectSpec("2DEFECTS", "2D Special Effects", 3, "Laboratory"),
    SubjectSpec("3DEFFEC3", "Advanced 3D Special Effects", 3, "Laboratory"),
    SubjectSpec("3DRENDER", "3D Effects and Rendering", 3, "Laboratory"),
    SubjectSpec("3DRIGING", "3D Rigging and Animation", 3, "Laboratory"),
    SubjectSpec("ACCOUNT1", "Fundamentals of Accounting", 3, "Lecture"),
    SubjectSpec("ACCTCOMB", "Accounting for Business Combinations", 3, "Lecture"),
    SubjectSpec("ACCTGOVT", "Accounting for Government and Non-profit Organizations", 3, "Lecture"),
    SubjectSpec("ACCTINFO", "Accounting Information System", 3, "Laboratory"),
    SubjectSpec("ACCTNRES", "Accountancy Research", 3, "Lecture"),
    SubjectSpec("ACCTSPEC", "Accounting for Special Transactions", 3, "Lecture"),
    SubjectSpec("ACELECT1", "Accountancy Elective 1", 3, "Lecture"),
    SubjectSpec("ACELECT2", "Accountancy Elective 2", 3, "Lecture"),
    SubjectSpec("ACELECT4", "Accountancy Elective 4", 3, "Lecture"),
    SubjectSpec("ADFLMSCO", "Advanced Film Scoring", 3, "Laboratory"),
    SubjectSpec("ADVADBAS", "Advanced Database Systems", 3, "Laboratory"),
    SubjectSpec("ANELECT1", "Animation Elective 1", 3, "Laboratory"),
    SubjectSpec("ANIDIREC", "Animation Direction", 3, "Laboratory"),
    SubjectSpec("ANITHES2", "Animation Production 2 (Production)", 3, "Laboratory"),
    SubjectSpec("APPDEVCS", "Applications Development for Computer Science", 3, "Laboratory"),
    SubjectSpec("APPDEVIT", "Applications Development for Information Technology", 3, "Laboratory"),
    SubjectSpec("APPLPHY1", "Applied Physics for Games 1", 3, "Laboratory"),
    SubjectSpec("ARRNORCH", "Arranging and Orchestration", 3, "Laboratory"),
    SubjectSpec("ARTAPPRE", "Art Appreciation", 3, "Lecture"),
    SubjectSpec("AUDICON1", "Auditing and Assurance: Concepts and Applications 1", 3, "Lecture"),
    SubjectSpec("AUDITCIS", "Auditing in a CIS Environment", 3, "Laboratory"),
    SubjectSpec("AUDVIDED", "Audio Video Editing", 3, "Laboratory"),
    SubjectSpec("AUTOMATA", "Automata Theory and Formal Languages", 3, "Lecture"),
    SubjectSpec("AVPHOTOG", "Advanced Digital Photography", 3, "Laboratory"),
    SubjectSpec("BASICFIN", "Basic Finance and Financial Management", 3, "Lecture"),
    SubjectSpec("CAFDESN2", "Computer-Aided Design 2", 3, "Laboratory"),
    SubjectSpec("CCELEC05", "Basic Cloud Computing Architecture", 3, "Laboratory"),
    SubjectSpec("CCELEC06", "Advanced Web Programming", 3, "Laboratory"),
    SubjectSpec("CCELEC07", "Linux Server Administration", 3, "Laboratory"),
    SubjectSpec("COLLDEVE", "Collection Development (Fashion Line Development)", 3, "Fashion Studio"),
    SubjectSpec("COMPOSIT", "Toon Boom Compositing", 3, "Laboratory"),
    SubjectSpec("COMPOSIT2", "Musical Composition 2", 3, "Laboratory"),
    SubjectSpec("COMPREND", "Compositing and Rendering", 3, "Laboratory"),
    SubjectSpec("CONMUSIC", "Contemporary Music", 3, "Lecture"),
    SubjectSpec("CONWORLD", "The Contemporary World", 3, "Lecture"),
    SubjectSpec("CSELEC05", "Enterprise Java Programming 1", 3, "Laboratory"),
    SubjectSpec("CSELEC06", "Advanced Web Programming", 3, "Laboratory"),
    SubjectSpec("CSELEC07", "Mobile Computing 1", 3, "Laboratory"),
    SubjectSpec("CSELEC13", "C#. NET Programming (Windows Form)", 3, "Laboratory"),
    SubjectSpec("CSTHES01", "Computer Science Thesis 1", 3, "Lecture"),
    SubjectSpec("DATACOMM", "Data Communications and Computer Networks", 3, "Laboratory"),
    SubjectSpec("DATSTRUC", "Data Structures and Algorithms", 3, "Laboratory"),
    SubjectSpec("DBDISMGT", "Distribution Management with Smart Logistic", 3, "Lecture"),
    SubjectSpec("DBPRIMKT", "Transformation of Traditional Industry - New Marketing", 3, "Lecture"),
    SubjectSpec("DESKPUB1", "Basic Desktop Publishing (Layout)", 3, "Laboratory"),
    SubjectSpec("DIGCINE2", "Advanced Digital Cinematography", 3, "Laboratory"),
    SubjectSpec("DIGICOLO", "Digital Imaging and Color Theory", 3, "Laboratory"),
    SubjectSpec("DIGMARKT", "Special Topics in Marketing & Advertising (Elective 3)", 3, "Lecture"),
    SubjectSpec("DRAPING2", "Draping 2 (Advanced Draping)", 3, "Fashion Studio"),
    SubjectSpec("DSELEC05", "Introduction to Data Mining", 3, "Laboratory"),
    SubjectSpec("DSELEC06", "Web Information Search & Management", 3, "Laboratory"),
    SubjectSpec("DSELEC07", "Fundamentals of Big Data Analytics", 3, "Laboratory"),
    SubjectSpec("DSELEC13", "Fundamentals of Applied Regression Analysis", 3, "Laboratory"),
    SubjectSpec("EXPIMUSC", "Experimental Music", 3, "Laboratory"),
    SubjectSpec("EXPLOR2D", "Creative Exploration in 2D Paperless", 3, "Laboratory"),
    SubjectSpec("FASHLAWS", "Business Laws for Fashion", 3, "Lecture"),
    SubjectSpec("FASTREND", "Fashion Trend Forecasting", 3, "Lecture"),
    SubjectSpec("FDTTHES1", "FDT Thesis 1 (Research Methods & Portfolio Preparation)", 3, "Lecture"),
    SubjectSpec("FEATFLM1", "Feature Film Scriptwriting Convention 1", 3, "Lecture"),
    SubjectSpec("FIELDMET", "Field Methods", 3, "Lecture"),
    SubjectSpec("FIGUDRAW", "Figure Drawing", 3, "Laboratory"),
    SubjectSpec("FILIPIN3", "Dalumat ng/sa Filipino", 3, "Lecture"),
    SubjectSpec("FILIPSYC", "Culture and Psychology/Filipino Psychology", 3, "Lecture"),
    SubjectSpec("FILIPWKL", "Kontekstuwalisadong Komunikasyon sa Filipino (Wika, Kultura, at Lipunan)", 3, "Lecture"),
    SubjectSpec("FILMDIRE", "Directing for Film", 3, "Lecture"),
    SubjectSpec("FLMCAPS3", "Film and Visual Effects Production 3 (Post-Production)", 3, "Laboratory"),
    SubjectSpec("FUNDREAL", "Fundamentals of Real Estate Management", 3, "Lecture"),
    SubjectSpec("GAMPROG2", "Game Programming 2", 3, "Laboratory"),
    SubjectSpec("GAMPROJ2", "Game Development Capstone Project 2", 3, "Laboratory"),
    SubjectSpec("GAMPROJ3", "Game Development Capstone Project 3", 3, "Laboratory"),
    SubjectSpec("GARMENT3", "Garment Construction 3", 3, "Fashion Studio"),
    SubjectSpec("GDELECT1", "Game Development Elective 1", 3, "Laboratory"),
    SubjectSpec("GDELECT2", "Game Development Elective 2", 3, "Laboratory"),
    SubjectSpec("GDELECT3", "Game Development Elective 3", 3, "Laboratory"),
    SubjectSpec("GDELECT4", "Game Development Elective 4", 3, "Laboratory"),
    SubjectSpec("GOVERBUS", "Governance, Business Ethics, Risk Mgmt, and Internal Control", 3, "Lecture"),
    SubjectSpec("GRAPHDES", "Graphic Design and Layout", 3, "Laboratory"),
    SubjectSpec("HOUSESUB", "Housing and Subdivision Development", 3, "Lecture"),
    SubjectSpec("HUMANRES", "Human Resource Management", 3, "Lecture"),
    SubjectSpec("IMAGEDIT", "Basic Image Editing and File Management", 3, "Laboratory"),
    SubjectSpec("IMAGEVID", "Image and Video Processing", 3, "Laboratory"),
    SubjectSpec("INCOMTAX", "Income Taxation", 3, "Lecture"),
    SubjectSpec("INDPSYCH", "Industrial/Organizational Psychology", 3, "Lecture"),
    SubjectSpec("INTACCT1", "Intermediate Accounting 1", 3, "Lecture"),
    SubjectSpec("INTACCT3", "Intermediate Accounting 3", 3, "Lecture"),
    SubjectSpec("IPRIGHTS", "Intellectual Property Rights for Sound and Media Content", 3, "Lecture"),
    SubjectSpec("ITELEC08", "Systems Analysis and Design", 3, "Laboratory"),
    SubjectSpec("ITELEC09", "Advanced User Interface Design for Web", 3, "Laboratory"),
    SubjectSpec("ITELEC10", "Advanced Web Programming", 3, "Laboratory"),
    SubjectSpec("ITELEC14", "Web Commercialization/Electronic Commerce", 3, "Laboratory"),
    SubjectSpec("ITELEC15", "Web Analytics", 3, "Laboratory"),
    SubjectSpec("KYBOARD2", "Keyboard 2", 3, "Laboratory"),
    SubjectSpec("LEVELDES", "Level Design", 3, "Laboratory"),
    SubjectSpec("LIFEDRW1", "Life Drawing 1 (Anatomy and Proportions)", 3, "Laboratory"),
    SubjectSpec("LITERSOC", "Literature and Society", 3, "Lecture"),
    SubjectSpec("MADPROJ2", "Multimedia Capstone Project 2", 3, "Laboratory"),
    SubjectSpec("MICROECO", "Basic Microeconomics", 3, "Lecture"),
    SubjectSpec("MIDISYS2", "MIDI Systems 2", 3, "Laboratory"),
    SubjectSpec("MMAELEC3", "Multimedia Arts Elective 3", 3, "Laboratory"),
    SubjectSpec("MMAFREL1", "Multimedia Arts Free Elective 1", 3, "Lecture"),
    SubjectSpec("MOBILDEV", "Mobile Game Development for Android", 3, "Laboratory"),
    SubjectSpec("MOTION03", "Advanced Motion Graphics (Compositing)", 3, "Laboratory"),
    SubjectSpec("MOTIONGP", "Motion Graphics and Compositing", 3, "Laboratory"),
    SubjectSpec("MSDPROJ3", "Music Project Capstone 3", 3, "Laboratory"),
    SubjectSpec("MUSPROD2", "Advanced Music Production (Scoring)", 3, "Laboratory"),
    SubjectSpec("NEWMEDIA", "Writing for New Media", 3, "Lecture"),
    SubjectSpec("NONLINE1", "Basic Non- Linear Video Editing", 3, "Laboratory"),
    SubjectSpec("NSTP002", "National Service Training Program 2", 2, "Lecture"),
    SubjectSpec("NSTPT001", "National Service Training Program 1", 2, "Lecture"),
    SubjectSpec("OBJECPRG", "Object Oriented Programming", 3, "Laboratory"),
    SubjectSpec("OBPARDES", "Object-Oriented Paradigm and Design", 3, "Laboratory"),
    SubjectSpec("OPERMGMT", "Operations Management", 3, "Lecture"),
    SubjectSpec("PACKAGED", "Package Design and Prototyping", 3, "Laboratory"),
    SubjectSpec("PAPERLES", "Toon Boom Paperless Animation", 3, "Laboratory"),
    SubjectSpec("PATHFIT3", "Individual/Dual Sports-Badminton", 2, "PE Classroom"),
    SubjectSpec("PATHFIT4", "Team Sports-Basketball", 2, "PE Classroom"),
    SubjectSpec("PATTERN3", "Patterns 3 (Special Patterns)", 3, "Fashion Studio"),
    SubjectSpec("PHYEDU03", "Physical Education 3 Individual/Dual Sports", 2, "PE Classroom"),
    SubjectSpec("PORTCONT", "Portfolio Content Creation", 3, "Laboratory"),
    SubjectSpec("PRINC3D1", "Principles of 3D Animation 1", 3, "Laboratory"),
    SubjectSpec("PRINC3D2", "Principle of 3D Animation 2", 3, "Laboratory"),
    SubjectSpec("PRINDES", "Principles of Design", 3, "Laboratory"),
    SubjectSpec("PRINMGMT", "Principles of Management", 3, "Lecture"),
    SubjectSpec("PRODMGMT", "Product Management", 3, "Lecture"),
    SubjectSpec("PROFPRAC", "Social Issues and Professional Practice in Computing", 3, "Lecture"),
    SubjectSpec("PROGLANG", "Structure of Programming Languages", 3, "Laboratory"),
    SubjectSpec("PRTFLDEV", "Portfolio Development", 3, "Laboratory"),
    SubjectSpec("PSYCSTAT", "Psychological Statistics 1", 3, "Lecture"),
    SubjectSpec("PSYELEC1", "Psychology Elective 1", 3, "Lecture"),
    SubjectSpec("PSYTHES2", "Psychology Research 2", 3, "Lecture"),
    SubjectSpec("PURPCOMM", "Purposive Communication", 3, "Lecture"),
    SubjectSpec("READHIST", "Readings in Philippine History", 3, "Lecture"),
    SubjectSpec("REALCONS", "Real Estate Consulting", 3, "Lecture"),
    SubjectSpec("REALECON", "Real Estate Economics", 3, "Lecture"),
    SubjectSpec("REALINVE", "Real Estate Consulting and Investment Analysis", 3, "Lecture"),
    SubjectSpec("REALMARK", "Real Estate Marketing and Brokerage", 3, "Lecture"),
    SubjectSpec("REALTAXT", "Business and Real Estate Taxation", 3, "Lecture"),
    SubjectSpec("REELECT1", "Real Estate Management Elective 1: Property Concepts and Specialized Developments", 3, "Lecture"),
    SubjectSpec("REELECT2", "Real Estate Management Elective 2: Human and Physical Geography", 3, "Lecture"),
    SubjectSpec("RETMERCH", "Retail Merchandising", 3, "Lecture"),
    SubjectSpec("SCRIPTGD", "Scriptwriting & StoryBoard Design", 3, "Laboratory"),
    SubjectSpec("SOCRESGO", "Social Responsibility and Good Governance", 3, "Lecture"),
    SubjectSpec("SOFTENG2", "Software Engineering 2", 3, "Laboratory"),
    SubjectSpec("SOUNDDSN", "Sound Design (Recording, Editing)", 3, "Laboratory"),
    SubjectSpec("SOUNENG3", "Sound Engineering 3 (Arranging)", 3, "Laboratory"),
    SubjectSpec("SOUNTVAD", "Sound and Music for TV and Advertising", 3, "Laboratory"),
    SubjectSpec("STRACOST", "Strategic Cost Management", 3, "Lecture"),
    SubjectSpec("STRATBUS", "Strategic Business Analysis", 3, "Lecture"),
    SubjectSpec("STRATMAN", "Strategic Management", 3, "Lecture"),
    SubjectSpec("TEXTILES", "Textile Science", 3, "Fashion Studio"),
    SubjectSpec("UNDESELF", "Understanding the Self", 3, "Lecture"),
    SubjectSpec("USERDESN", "Usability, HCI and User Interaction Design", 3, "Laboratory"),
    SubjectSpec("USERDSGN", "Introduction to User Interface Design", 3, "Laboratory"),
    SubjectSpec("VIDPROD1", "Video Production 1 (Pre-Production and Production)", 3, "Laboratory"),
    SubjectSpec("VOCAPROD", "Vocal Arranging and Production", 3, "Laboratory"),
    SubjectSpec("WEBPROJ1", "Web Development Capstone Project 1", 3, "Laboratory"),
]

# Balanced iACADEMY term enrollments for seeded/existing cohorts (~14-15 units/cohort = 157 units <= 180 faculty cap)
DEFAULT_COHORT_CURRICULUM: Dict[str, List[str]] = {
    "BSCS-1A": ["OBJECPRG", "DATSTRUC", "PURPCOMM", "UNDESELF", "NSTPT001"],
    "BSCS-1B": ["OBJECPRG", "DATSTRUC", "PURPCOMM", "READHIST", "NSTPT001"],
    "BSCS-2A": ["APPDEVCS", "ADVADBAS", "OBPARDES", "CONWORLD", "PATHFIT3"],
    "BSCS-2B": ["APPDEVCS", "ADVADBAS", "DATACOMM", "ARTAPPRE", "NSTP002"],
    "BSCS-3A": ["SOFTENG2", "PROGLANG", "AUTOMATA", "CSELEC05", "CSTHES01"],
    "BSCS-3B": ["SOFTENG2", "PROGLANG", "AUTOMATA", "CSELEC06", "PROFPRAC"],
    "BSCS-SEG31": ["SOFTENG2", "PROGLANG", "AUTOMATA", "CSELEC05", "CSTHES01"],
    "BSIT-1A": ["OBJECPRG", "DATSTRUC", "USERDSGN", "PURPCOMM", "PHYEDU03"],
    "BSIT-1B": ["OBJECPRG", "USERDSGN", "FILIPWKL", "UNDESELF", "NSTPT001"],
    "BSIT-2A": ["APPDEVIT", "ITELEC08", "ITELEC09", "DATACOMM", "PATHFIT4"],
    "BSIT-2B": ["APPDEVIT", "ITELEC08", "ITELEC10", "ADVADBAS", "NSTP002"],
}


def seed_cohort_curriculum(
    cohort_codes: List[str], subject_codes: set[str]
) -> Dict[str, List[str]]:
    """Return balanced curriculum enrollments for any cohort list."""
    fallback_tracks: List[List[str]] = [
        ["OBJECPRG", "DATSTRUC", "PURPCOMM", "UNDESELF", "NSTPT001"],
        ["APPDEVCS", "ADVADBAS", "DATACOMM", "ARTAPPRE", "PATHFIT3"],
        ["SOFTENG2", "PROGLANG", "AUTOMATA", "CSELEC05", "CSTHES01"],
    ]
    result: Dict[str, List[str]] = {}
    for idx, code in enumerate(cohort_codes):
        chosen = DEFAULT_COHORT_CURRICULUM.get(
            code, fallback_tracks[idx % len(fallback_tracks)]
        )
        result[code] = [s for s in chosen if s in subject_codes]
    return result
