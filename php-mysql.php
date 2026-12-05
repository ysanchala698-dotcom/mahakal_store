<?php
$host="localhost";
$userame="root";
$password=null;

try{
    sconn=new.PDO("mysql:host=$host,dbname=collage"$userame,$password);
    $conn->setattribute(PDO::ATTR_errmode,PDO::ATTR_errmode_eception);
    echo="this are record not avalable";
}catch(pdo_eception $err){
    echo="connection fail $err->getmassage()";
}
?>