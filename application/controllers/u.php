  <?php 

  /// Main custom_sections Section

  public function custom_section($msg, $cv_id, $cv_item){
    if(strtolower($msg)=="none"){
      $data = array(
            "feedback"=>[
              "a"=>"<b> A BIG CONGRATULATIONS !!!</b>. You are really amazing and a delight to work with. ",
              "b"=>"Reply with 'Preview' (without quotes) to preview and download your CV/Resume ",
              "c"=>"Want to create another CV? yu can do so by typing 'New' (without quotes)",
              "d"=>"Type 'Logout' (without quotes) if you want to Sign Out now",
            ],
            "nextUrl"=>"cv_preview/$cv_id",);   
      echo json_encode($data);
    }
    else {
      if ($cv_item =='cus_title'){
        $this->cus_title($msg, $cv_id);
      }  
      if ($cv_item =='cus_info'){
        $this->cus_info($msg, $cv_id);
      }   
    }
  }


  //Sub custom_sections Sections
  public function cus_title($msg, $cv_id){
    if(strtolower($msg)=='done'){
      $data = array(
            "feedback"=>[
              "a"=>"<b> A BIG CONGRATULATIONS !!!</b>. You are really amazing and a delight to work with. ",
              "b"=>"Reply with 'Preview' (without quotes) to preview and download your CV/Resume ",
              "c"=>"Want to create another one? yu can do that by typing 'New' (without quotes)",
              "d"=>"Type 'Logout' (without quotes) if you want to Sign Out now",
            ],
            "nextUrl"=>"cv_preview/$cv_id",);   
           echo json_encode($data);
    }
    else
    { 
      if($this->db->insert('custom_sections', array('cus_uc_id'=>$cv_id, 'cus_title'=>$msg))){
        $cusId = $this->db->insert_id();
        $this->session->set_userdata('cusId', $cusId);
        $this->session->set_userdata('cus_title', $msg);
         $data = array(
          "feedback"=>[
            "a"=>"What Remarkable things would you like your employer to know about your <b>$msg</b>?",
            "b"=>"If you have more than one entries, separate each with a semicolon (;) ",
            "c"=>"e.g Awarded best designer for Afri-Fashion show 2016; Nominated for best custume design in 2017 - GRAMMY Awards 2017 ",
          ],
          "nextUrl"=>"new_cv_parser/cus_info/cus");   
         echo json_encode($data);

      }
      else
      {
         $data = array(
          "feedback"=>[
            "a"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not process that request",
              "b"=>"If there is a section you want to add that I did not include you can add it now",
              "c"=>"Some of such sections can be Nominations/Awards, Publications, Seminars/Trainings, etc",
              "d"=>"No matter what, ensure the section is relevant to the job you are applying for",
              "g"=>'What would you title this section...?',
              "h"=>'Reply with "done" (without quotes) if you do not intend to add any sections '
            ],
            "nextUrl"=>"new_cv_parser/cus_title/cus",);     
         echo json_encode($data);
      }
    }
  }

  public function cus_info($msg, $cv_id){
     $cusId = $this->session->userdata['cusId'];
     $cus_title = $this->session->userdata['cus_title'];
      if($this->db->update('custom_sections', array('cus_info'=>$msg), array('cus_uc_id'=>$cusId) )){
         $data = array(
          "feedback"=>[
            "b"=>"You can still add another <b>Section</b> that I may not have presented...",
            "c"=>"Some of such sections can be Nominations/Awards, Publications, Seminars/Trainings, etc",
            "d"=>"No matter what, ensure the section is relevant to the job you are applying for",
            "h"=>'Reply with "done" (without quotes) if you do not intend to add any sections'
            ],
            "nextUrl"=>"new_cv_parser/cus_title/cus",) 
         echo json_encode($data);

      }
      else
      {
         $data = array(
          "feedback"=>[
            "a"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not process that request",
            "d"=>"What Remarkable things would you like your employer to know about your <b>$cus_title</b>?",
            "b"=>"If you have more than one entries, separate each with a semicolon (;) ",
            "c"=>"e.g Awarded best designer for Afri-Fashion show 2016; Nominated for best custume design in 2017 - GRAMMY Awards 2017 ",
          ],
          "nextUrl"=>"new_cv_parser/cus_info/cus");     
         echo json_encode($data);
      }
    }
  }